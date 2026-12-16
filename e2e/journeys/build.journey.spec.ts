import { test, expect, appHost as root, platformKey, settleAuth } from './helpers';
import type { Page } from '@playwright/test';
import { BUILD_MS, asUser, composer, description, keepsEarlierChanges, ownArchives, openToolCalls, orgMetadata, readyToSend, repliesThatFetched, versionReady } from './build-helpers';

/**
 * Build journey — an admin describes an app and Base's agent builds it, live on the test
 * platform (spec 001: BUILD-01 to BUILD-06, BUILD-19, BUILD-26; spec 007: SEED-02 to SEED-04). One project, built twice, in one tab: the
 * tab that sends a request runs its deploy, and closing it ends the request. It spends the
 * platform's credits and takes minutes, so it runs before a release (plan.md Risks 6).
 */
// Every page lives under the platform, named here so the ledger sees the path.
const appHost = `${root}/platform/${platformKey}`;

test.describe.configure({ mode: 'serial' });

test.describe('build journey', () => {
  test.setTimeout(BUILD_MS + 5 * 60_000);
  // A thin description: the agent builds its best guess without asking (BUILD-19).
  const text = description('a CRM');
  let page: Page;
  let setUpBefore = false;
  let name = '';

  test.beforeAll(async ({ browser }, info) => {
    page = await browser.newPage({ storageState: info.project.use.storageState as string });
    await settleAuth(page);
    const apps = (await orgMetadata(page)).apps as Record<string, Record<string, unknown>> | undefined;
    setUpBefore = !!apps?.base?.builderAgentId;
  });
  test.afterAll(() => page.close());

  test('BUILD-05 · the first build on a platform sets Base up there and checks its machine', async () => {
    await page.goto(appHost);
    await page.getByLabel('What do you want to build?').fill(text);
    await page.getByRole('button', { name: 'Start building' }).click();
    if (!setUpBefore) {
      // A platform nobody has built on: Base says what it is doing before the build starts.
      await expect(page.getByText(/Setting up Base on this platform|Checking that Base’s agent can fetch ibl.ai’s skills here/)).toBeVisible();
    }
    await page.waitForURL(/\/projects\/\d+/, { timeout: 180_000 });
    const base = ((await orgMetadata(page)).apps as Record<string, Record<string, unknown>>).base;
    expect(base.builderAgentId).toEqual(expect.any(String));
    expect(Date.parse(String(base.machineCheckedAt))).not.toBeNaN();
  });

  test('BUILD-06 · before the first request, Base says building uses the platform’s credits', async () => {
    await expect(page.getByText('Building uses this platform’s credits.')).toBeVisible({ timeout: 60_000 });
    await expect(page.getByText(/Working ·/)).toHaveCount(0);
  });

  test('BUILD-01 · the description waits in the chat with nothing attached, and one Send starts the build', async () => {
    // The page's title, not the SDK chat's welcome heading.
    name = (await page.getByRole('heading', { level: 1 }).and(page.locator(':not([data-testid="welcome-heading"])')).textContent())?.trim() ?? '';
    expect(name).toContain('CRM');
    await expect(page.getByText(/Your description is in the chat below\. Send it/)).toBeVisible();
    await expect(composer(page)).toHaveValue(text);
    await readyToSend(page);
    await composer(page).press('Enter');
    await expect(page.getByRole('region', { name: 'Chat' }).getByText(text)).toBeVisible({ timeout: 30_000 });
  });

  test('BUILD-04 · while the agent works, the request shows its time and the platform’s balance', async () => {
    await expect(page.getByText(/^Working · \d+:\d\d$/)).toBeVisible({ timeout: 60_000 });
    // The balance shows where the platform keeps a credit account, and nothing stands in for one where it doesn't.
    const account = await asUser(page, 'GET', `/api/billing/account/?platform_key=${platformKey}`);
    if (account.status === 200) await expect(page.getByText(/^[\d,.]+ credits left$/)).toBeVisible();
    else {
      expect(account).toMatchObject({ status: 400, body: { detail: 'No credit account supported for this platform.' } });
      await expect(page.getByText(/credits left/)).toHaveCount(0);
    }
  });

  test('PREV-07 · while the first version is prepared, the preview shows the wait, never “No version yet”', async () => {
    const pane = page.getByRole('region', { name: 'Preview' });
    // The request ended and its version is on its way: the header's wait is heard, and the body waits with it.
    await expect(pane.getByText('Preparing version 1…')).toBeAttached({ timeout: BUILD_MS });
    await expect(pane.getByRole('status', { name: 'Loading' })).toBeVisible();
    await expect(pane.getByText('No version yet')).toHaveCount(0);
  });

  test('BUILD-02 · a finished request becomes a version the preview shows, and a screen reader hears it', async () => {
    const pane = page.getByRole('region', { name: 'Preview' });
    await versionReady(page, 1);
    await expect(page.getByText('Version 1 is ready.')).toBeAttached();
    await expect(pane.getByTitle(`Preview of ${name}`)).toHaveAttribute('src', /^https:\/\/[a-z0-9-]+\.iblai\.me/);
    await expect(pane.getByText('Anyone with this address can open it.')).toBeVisible();
    await pane.getByRole('button', { name: 'Versions (1)' }).click();
    const sheet = page.getByRole('dialog', { name: 'Versions' });
    await expect(sheet.getByText('Ready', { exact: true })).toBeVisible();
    await expect(sheet.getByText(/^Changed /)).toBeVisible();
    await page.keyboard.press('Escape');
  });

  test('SEED-02 · the agent fetched ibl.ai’s base skills and built the app from them (spec 007)', async () => {
    // The turn's "Used N tools" record lists each tool call with its command (show_reasoning); the fetch names the repository.
    await openToolCalls(page);
    await expect(page.getByRole('region', { name: 'Chat' }).getByText(/github\.com\/iblai\/base/).first()).toBeAttached({ timeout: 30_000 });
  });

  test('SEED-03 · the version built from the skills opens in the preview', async () => {
    const frame = page.getByRole('region', { name: 'Preview' }).frameLocator(`iframe[title="Preview of ${name}"]`);
    await expect(frame.locator('body')).not.toBeEmpty({ timeout: 120_000 });
  });

  test('BUILD-19 · a thin description gets a first version without questions, and the chat lists what was assumed', async () => {
    const chat = page.getByRole('region', { name: 'Chat' });
    // One request made version 1: the builder never had to answer a question first.
    await expect(chat.getByText(text)).toHaveCount(1);
    await expect(chat.getByText(/assum/i).last()).toBeVisible();
  });

  test('BUILD-03 · the preview keeps the ready version while a change is built, then switches to it', async () => {
    const pane = page.getByRole('region', { name: 'Preview' });
    const frame = pane.getByTitle(`Preview of ${name}`);
    const first = await frame.getAttribute('src');
    await composer(page).fill('Add a footer that says “Built with Base”.');
    await composer(page).press('Enter');
    await expect(page.getByText(/^Working · \d+:\d\d$/)).toBeVisible({ timeout: 60_000 });
    await expect(pane.getByText('Version 1', { exact: true })).toBeVisible();
    await expect(frame).toHaveAttribute('src', first!);
    await versionReady(page, 2);
    await expect(page.getByText('Version 2 is ready.')).toBeAttached();
  });

  test('SEED-04 · a later request fetches the skills again and keeps the first version’s app', async () => {
    await keepsEarlierChanges(page, Number(/\/projects\/(\d+)/.exec(page.url())![1]), 2, 'Built with Base');
    await expect.poll(() => repliesThatFetched(page), { timeout: 30_000 }).toBeGreaterThanOrEqual(2);
  });

  test('BUILD-26 · each version keeps its own archive: after version 2, version 1’s still holds version 1’s app', async () => {
    await ownArchives(page, Number(/\/projects\/(\d+)/.exec(page.url())![1]), 2, 'Built with Base');
  });
});
