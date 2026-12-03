import { test, expect, appHost as root, platformKey, settleAuth } from './helpers';
import type { Page } from '@playwright/test';
import { submitLogin } from '../login';
import {
  BUILD_MS,
  asUser,
  composer,
  description,
  orgMetadata,
  projectUrl,
  starterChip,
  startProject,
} from './build-helpers';

/**
 * Build roles journey — who may build and how a project reads to everyone else (spec 001:
 * BUILD-12, BUILD-14 to BUILD-17): another admin reads a project read-only, a member is refused by
 * the platform itself, a phone and a keyboard reach every control, and a built app changes nothing
 * on the platform but its own deploys. Live on the test platform.
 */
// Every page lives under the platform, named here so the ledger sees the path.
const appHost = `${root}/platform/${platformKey}`;

/** The signed-in user's username, as the SDK keeps it. */
const usernameOf = (page: Page) =>
  page.evaluate(() => {
    for (const key of ['userData', 'ibl_user_data']) {
      try {
        const name = JSON.parse(localStorage.getItem(key) ?? 'null')?.user_nicename;
        if (name) return String(name);
      } catch {
        // the next key
      }
    }
    return '';
  });

test.describe('build roles journey: another admin', () => {
  test.setTimeout(5 * 60_000);
  test.skip(
    !process.env.PLAYWRIGHT_ADMIN2_USERNAME || !process.env.PLAYWRIGHT_ADMIN2_PASSWORD,
    'no second admin in e2e/.env.development: pnpm e2e:accounts creates one',
  );
  test.use({
    storageState: async ({ browserName }, use) => {
      await use(`playwright/.auth/admin2-${browserName}.json`);
    },
  });

  test('BUILD-12 · another admin reads a project read-only, with who can continue it, and cannot send', async ({ browser, page }, info) => {
    // The project is the main admin's, started in their own session.
    const admin = await browser.newPage({ storageState: info.project.use.storageState as string });
    await settleAuth(admin);
    const owner = await usernameOf(admin);
    const id = await startProject(admin, description('a page that says hello'));
    await admin.close();

    await page.goto(projectUrl(id));
    await expect(page.getByText(`Only ${owner} can continue this project.`)).toBeVisible({ timeout: 60_000 });
    await expect(page.locator('#chat-input-textarea:enabled')).toHaveCount(0);
    await expect(starterChip(page)).toHaveCount(0);
    for (const name of ['Stop', 'Continue', 'Try again', 'Fix it', 'Publish']) {
      await expect(page.getByRole('button', { name, exact: true })).toHaveCount(0);
    }
  });
});

test.describe('build roles journey: a member', () => {
  test.skip(
    !process.env.PLAYWRIGHT_MEMBER_USERNAME || !process.env.PLAYWRIGHT_MEMBER_PASSWORD,
    'no member account in e2e/.env.development: pnpm e2e:accounts creates one',
  );
  test.use({
    storageState: async ({ browserName }, use) => {
      await use(`playwright/.auth/member-${browserName}.json`);
    },
  });

  test('BUILD-14 · a member is never offered a build, and the platform refuses one asked for directly', async ({ page }) => {
    await page.goto(appHost);
    await expect(page.getByRole('heading', { name: 'Building here needs an admin' })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByLabel('What do you want to build?')).toHaveCount(0);
    await page.goto(`${appHost}/projects/1`);
    await expect(page.getByRole('heading', { name: 'Building here needs an admin' })).toBeVisible({ timeout: 30_000 });

    // Asking the platform itself: creating Base's agent, then changing the one that builds.
    const me = await usernameOf(page);
    expect(me).not.toBe('');
    const created = await asUser(page, 'POST', `/api/ai-mentor/orgs/${platformKey}/users/${me}/mentor-with-settings/`, {
      template_name: 'ai-mentor',
      new_mentor_name: 'e2e-member-refused',
    });
    expect(created.status).toBe(403);
    const base = ((await orgMetadata(page)).apps as Record<string, Record<string, string>> | undefined)?.base;
    if (base?.builderAgentId) {
      const changed = await asUser(page, 'PUT', `/api/ai-mentor/orgs/${platformKey}/users/${me}/mentors/${base.builderAgentId}/settings/`, {
        allow_anonymous: true,
      });
      expect(changed.status).toBe(403);
    }
  });
});

test.describe('build roles journey: the builder on a phone', () => {
  test.setTimeout(5 * 60_000);
  test.use({ hasTouch: true });

  test('BUILD-15 · at 412 px chat and preview are two views, nothing scrolls sideways, and every control is a touch target', async ({ page }) => {
    await page.setViewportSize({ width: 412, height: 915 });
    await startProject(page, description('a page that says hello'));
    const views = page.getByRole('tablist', { name: 'Chat and preview' });
    await expect(views).toBeVisible({ timeout: 60_000 });
    await expect(page.getByRole('region', { name: 'Chat' })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Preview' })).toBeHidden();
    await views.getByRole('tab', { name: 'Preview' }).tap();
    await expect(page.getByRole('region', { name: 'Preview' })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Chat' })).toBeHidden();
    await expect(views.getByRole('tab', { name: 'Preview' })).toHaveAttribute('aria-selected', 'true');
    await views.getByRole('tab', { name: 'Chat' }).tap();
    for (const tab of await views.getByRole('tab').all()) expect((await tab.boundingBox())!.height).toBeGreaterThanOrEqual(40);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});

test.describe('build roles journey: the builder', () => {
  test('BUILD-16 · from the keyboard alone the builder sends, stops the agent and moves between chat and preview', async ({ page }) => {
    test.setTimeout(10 * 60_000);
    await page.setViewportSize({ width: 412, height: 915 });
    await startProject(page, description('a page that says hello'));
    await expect(starterChip(page)).toHaveAttribute('data-status', 'success', { timeout: 60_000 });

    // Tab from the views to the composer, and send with Enter.
    await page.getByRole('tab', { name: 'Chat' }).focus();
    for (let i = 0; i < 40 && !(await composer(page).evaluate((el) => el === document.activeElement)); i++) await page.keyboard.press('Tab');
    await expect(composer(page)).toBeFocused();
    await page.keyboard.press('Enter');

    // Back to Stop, named with its visible text, and press it.
    const stop = page.getByRole('button', { name: 'Stop', exact: true });
    await expect(stop).toBeEnabled({ timeout: 120_000 });
    for (let i = 0; i < 40 && !(await stop.evaluate((el) => el === document.activeElement)); i++) await page.keyboard.press('Shift+Tab');
    await expect(stop).toBeFocused();
    await expect(stop).toHaveText('Stop');
    await page.keyboard.press('Enter');
    await expect(page.getByText(/Stopping after the agent’s current step…|Stopped\. The request ended without a new version\./)).toBeVisible();

    // The views: Preview from the keyboard.
    const preview = page.getByRole('tab', { name: 'Preview' });
    for (let i = 0; i < 40 && !(await preview.evaluate((el) => el === document.activeElement)); i++) await page.keyboard.press('Shift+Tab');
    await expect(preview).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('region', { name: 'Preview' })).toBeVisible();
  });

  test('BUILD-17 · an app that needs its own agent changes nothing on the platform, and its first run picks or creates one', async ({ page, browser }) => {
    test.setTimeout(BUILD_MS + 10 * 60_000);
    const me = await usernameOf(page);
    // The platform's agents; a refused read (the search rate-limits) is retried, never read as none.
    const agents = async () => {
      let read: Awaited<ReturnType<typeof asUser>> | null = null;
      const list = `/api/search/orgs/${platformKey}/users/${me}/mentors/?limit=100`;
      await expect.poll(async () => (read = await asUser(page, 'GET', list)).status, { timeout: 120_000, intervals: [10_000] }).toBe(200);
      read = read!;
      const rows = (Array.isArray(read.body) ? read.body : (read.body?.results ?? [])) as { unique_id: string }[];
      expect(rows.length).toBeGreaterThan(0);
      return rows.map((row) => row.unique_id);
    };
    // Other apps' runs share the test platform: only an agent this builder made counts.
    const madeHere = async (since: string[]) => {
      const made: string[] = [];
      for (const id of (await agents()).filter((id) => !since.includes(id))) {
        const { status, body } = await asUser(page, 'GET', `/api/ai-mentor/orgs/${platformKey}/users/${me}/mentors/${id}/settings/`);
        expect(status).toBe(200);
        if (body.created_by === me) made.push(id);
      }
      return made;
    };
    const before = await agents();
    const settings = (await orgMetadata(page)) as Record<string, unknown>;

    await startProject(page, description('a help desk where customers ask an AI agent about their orders'));
    await expect(starterChip(page)).toHaveAttribute('data-status', 'success', { timeout: 60_000 });
    await composer(page).press('Enter');
    const pane = page.getByRole('region', { name: 'Preview' });
    await expect(pane.getByText('Version 1', { exact: true })).toBeVisible({ timeout: BUILD_MS });
    const site = (await pane.locator('iframe').getAttribute('src'))!;

    expect(await madeHere(before)).toEqual([]);
    // The platform's own settings are as they were, and no app's namespace was added.
    const { apps: appsAfter, ...restAfter } = (await orgMetadata(page)) as Record<string, unknown>;
    const { apps: appsBefore, ...restBefore } = settings;
    expect(restAfter).toEqual(restBefore);
    expect(Object.keys(appsAfter as object).sort()).toEqual(Object.keys(appsBefore as object).sort());

    // The built app, in its own tab, signs in like any app and opens on its first-run screen.
    const app = await browser.newPage({ storageState: { cookies: [], origins: [] } });
    await app.goto(`${site}/setup`);
    await app.waitForURL((url) => !url.href.startsWith(site), { timeout: 60_000 });
    await submitLogin(app, process.env.PLAYWRIGHT_USERNAME!, process.env.PLAYWRIGHT_PASSWORD!);
    // The SDK's first sign-in can bounce through the login page again, even after /setup showed,
    // and land on the home page: back to /setup and its first step until the second one holds.
    const named = app.getByRole('heading', { name: 'What is this app called?' });
    const agentStep = app.getByRole('heading', { name: 'Which agent does the home page talk to?' });
    await expect(async () => {
      await app.waitForURL((url) => url.href.startsWith(site) && !url.pathname.startsWith('/sso-login'), { timeout: 30_000 });
      if (new URL(app.url()).pathname !== '/setup') await app.goto(`${site}/setup`);
      await expect(named).toBeVisible({ timeout: 20_000 });
      await app.getByLabel('App name').fill('E2E help desk');
      await app.getByRole('button', { name: 'Continue' }).click({ timeout: 10_000 });
      await expect(agentStep).toBeVisible({ timeout: 20_000 });
    }).toPass({ timeout: 240_000 });
    await expect(app.getByRole('button', { name: 'Create a new agent instead' })).toBeVisible();
    await app.close();
    expect(await madeHere(before)).toEqual([]);
  });
});
