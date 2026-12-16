import { test, expect, appHost as root, platformKey, settleAuth } from './helpers';
import type { Page } from '@playwright/test';
import { HELP_MS, submitLogin } from '../login';
import { BUILD_MS, composer, description, readyToSend, startProject, versionReady } from './build-helpers';

/**
 * Preview journey — the builder checks a ready version the way its users will: at three widths,
 * on any of its pages, reloaded, in a tab of its own, and signed in (spec 001: PREV-01 to
 * PREV-05, BUILD-25, BUILD-28). One two-page version, built live on the test platform, in one tab.
 */
// Every page lives under the platform, named here so the ledger sees the path.
const appHost = `${root}/platform/${platformKey}`;

test.describe.configure({ mode: 'serial' });

test.describe('preview journey', () => {
  test.setTimeout(BUILD_MS + 5 * 60_000);
  let page: Page;
  let site = '';
  const pane = () => page.getByRole('region', { name: 'Preview' });
  const frame = () => pane().locator('iframe');
  const viewport = () => pane().getByTestId('preview-viewport');

  test.beforeAll(async ({ browser }, info) => {
    test.setTimeout(BUILD_MS + 5 * 60_000);
    page = await browser.newPage({ storageState: info.project.use.storageState as string });
    await settleAuth(page);
    await startProject(page, description('a small site with a home page and an About page at /about'));
    await readyToSend(page);
    await composer(page).press('Enter');
    await versionReady(page, 1);
    site = (await frame().getAttribute('src'))!.replace(/\/$/, '');
    expect(page.url()).toContain(appHost);
  });
  test.afterAll(() => page.close());

  test('PREV-01 · the preview redraws at desktop, tablet and phone width, the picked one marked', async () => {
    const widths = pane().getByRole('group', { name: 'Width' });
    await expect(widths.getByRole('button', { name: 'Desktop' })).toHaveAttribute('aria-pressed', 'true');
    // Desktop fills the pane; tablet and phone are their own widths exactly, whatever the pane's.
    const full = (await viewport().boundingBox())!.width;
    for (const [name, exact] of [['Tablet', 768], ['Phone', 390]] as const) {
      await widths.getByRole('button', { name }).click();
      await expect(widths.getByRole('button', { name })).toHaveAttribute('aria-pressed', 'true');
      await expect.poll(async () => Math.round((await viewport().boundingBox())!.width)).toBe(exact);
    }
    await widths.getByRole('button', { name: 'Desktop' }).click();
    await expect.poll(async () => (await viewport().boundingBox())!.width).toBe(full);
    // The page itself never scrolls sideways for it.
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  });

  test('BUILD-25 · no file card for the version’s archive shows in the chat, so nothing there opens an editor', async () => {
    const chat = page.getByRole('region', { name: 'Chat' });
    // The SDK drew the hand-over's card, and Base hides it.
    const card = chat.getByTestId('canvas-message-preview').last();
    await expect(card).toBeAttached();
    await expect(card).toBeHidden();
    await expect(chat.getByRole('button', { name: 'Open Canvas' })).toHaveCount(0);
    await expect(chat.getByRole('textbox', { name: 'Text editor' })).toHaveCount(0);
    // The version is the preview's.
    expect((await frame().getAttribute('src'))!.startsWith(site)).toBe(true);
  });

  test('BUILD-28 · the project page never scrolls as a whole; the chat and the preview scroll inside their panes', async () => {
    const chat = page.getByRole('region', { name: 'Chat' });
    const main = page.locator('#main-content');
    // Short enough that the conversation runs past the chat: what the page must not scroll for.
    await page.setViewportSize({ width: 1280, height: 560 });
    await expect
      .poll(() => chat.evaluate((region) => [...region.querySelectorAll('*')].some((el) => getComputedStyle(el).overflowY === 'auto' && el.scrollHeight > el.clientHeight + 1)))
      .toBe(true);
    expect(await main.evaluate((m) => m.scrollHeight - m.clientHeight)).toBeLessThanOrEqual(0);
    for (const region of [chat, pane()]) {
      await region.hover();
      await page.mouse.wheel(0, 3_000);
    }
    await page.waitForTimeout(500);
    expect(await main.evaluate((m) => m.scrollTop)).toBe(0);
    expect(await page.evaluate(() => document.documentElement.scrollTop)).toBe(0);
    await page.setViewportSize({ width: 1280, height: 720 });
  });

  test('PREV-02 · one of the version’s pages, or a typed path, opens in the preview', async () => {
    const pages = pane().getByLabel('Page', { exact: true });
    // The version's pages, read from its archive: the home page and the one the request asked for.
    await expect(pages.locator('option')).not.toHaveCount(1, { timeout: 60_000 });
    await expect(pages.locator('option[value="/about"]')).toHaveCount(1);
    await pages.selectOption('/about');
    await expect(frame()).toHaveAttribute('src', `${site}/about`);
    await pane().getByLabel('Path').fill('agents');
    await pane().getByLabel('Path').press('Enter');
    await expect(frame()).toHaveAttribute('src', `${site}/agents`);
    await pages.selectOption('/');
    await expect(frame()).toHaveAttribute('src', `${site}/`);
  });

  test('PREV-03 · Refresh reloads the same page of the same version', async () => {
    await pane().getByLabel('Page', { exact: true }).selectOption('/about');
    const before = await frame().elementHandle();
    await pane().getByRole('button', { name: 'Refresh' }).click();
    await expect.poll(async () => before!.evaluate((el) => el.isConnected)).toBe(false);
    await expect(frame()).toHaveAttribute('src', `${site}/about`);
    await expect(pane().getByText('Version 1', { exact: true })).toBeVisible();
  });

  test('PREV-04 · the version opens in a new tab at the project’s preview address, which anyone with it can open', async () => {
    const link = pane().getByRole('link', { name: 'Open this page in a new tab' });
    await expect(link).toHaveAttribute('href', `${site}/about`);
    await expect(link).toHaveAttribute('target', '_blank');
    // Opened on its own, the address answers anyone: it serves the app, which then asks them to sign in.
    const opened = page.waitForEvent('popup');
    await link.click();
    const tab = await opened;
    await tab.waitForLoadState('domcontentloaded');
    expect((await page.request.get(`${site}/about`, { failOnStatusCode: false })).status()).toBe(200);
    await tab.close();
    await expect(pane().getByText('Anyone with this address can open it.')).toBeVisible();
  });

  test('PREV-05 · an app with sign-in opens in its own tab to sign in, and comes back signed in', async () => {
    // Framed, the app cannot sign in: it asks Base, which offers its own tab instead.
    await expect(pane().getByText('This version asks you to sign in, which works in its own tab.')).toBeVisible({ timeout: 60_000 });
    const opened = page.waitForEvent('popup');
    await pane().getByRole('link', { name: 'Open it to sign in' }).click();
    const tab = await opened;
    // The login page signs in a builder it already knows without asking; anyone else signs in there.
    let asked = false;
    await expect(async () => {
      if (!asked && !tab.url().startsWith(site) && (await tab.locator('input[type="password"]').isVisible())) {
        asked = true;
        await submitLogin(tab, process.env.PLAYWRIGHT_USERNAME!, process.env.PLAYWRIGHT_PASSWORD!);
      }
      expect(tab.url().startsWith(site) && !new URL(tab.url()).pathname.startsWith('/sso-login')).toBe(true);
      expect(await tab.evaluate(() => !!localStorage.getItem('dm_token'))).toBe(true);
    }).toPass({ timeout: 120_000 + HELP_MS });
    await tab.close();
  });
});
