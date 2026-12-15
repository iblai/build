import { test, expect, appHost as root, platformKey } from './helpers';
import type { Page } from '@playwright/test';
import { asUser, usernameOf } from './build-helpers';
import { expectSoundAt412 } from './a11y';

/**
 * Connectors journey — the platform's connectors through the SDK's MCP tab on Base's agent
 * (spec 002: CONN-01 to CONN-09). Connecting to an outside tool needs that tool's account or a
 * server that answers, which the test platform does not hold; CONN-04, CONN-05 and CONN-07 stay
 * open until it does. A connector the journey adds carries `E2E` and is removed again.
 */
// Every page lives under the platform, named here so the ledger sees the path.
const appHost = `${root}/platform/${platformKey}`;
const connectorsPage = `${appHost}/connectors`;

/** Adds a connector of Base's agent through the SDK's own form; returns its id on the platform. The address answers nothing. */
async function addConnector(page: Page, name: string): Promise<number> {
  const main = page.locator('#main-content');
  // Offered to the admin: the platform grants them the SDK's create permission, which Base hands on (CONN-06).
  const add = main.getByRole('button', { name: 'Add Connector' });
  await expect(add).toBeVisible({ timeout: 60_000 });
  await add.click();
  const dialog = page.getByRole('dialog', { name: 'Add MCP Connector' });
  await dialog.getByPlaceholder('Enter connector name').fill(name);
  await dialog.getByPlaceholder('https://api.example.com/mcp').fill('https://example.invalid/mcp');
  await dialog.getByRole('radio', { name: 'This Agent' }).click();
  const [created] = await Promise.all([
    page.waitForResponse((r) => r.request().method() === 'POST' && new URL(r.url()).pathname.endsWith('/mcp-servers/')),
    dialog.getByRole('button', { name: 'Connect', exact: true }).click(),
  ]);
  expect(created.status()).toBe(201);
  const { id } = (await created.json()) as { id: number };
  await expect(dialog).toBeHidden({ timeout: 30_000 });
  return id;
}

/** Removes connector `id`, whatever a test left of it. */
async function removeConnector(page: Page, id: number) {
  const removed = await asUser(page, 'DELETE', `/api/ai-mentor/orgs/${platformKey}/users/${await usernameOf(page)}/mcp-servers/${id}/`);
  expect([204, 404]).toContain(removed.status);
}

test.describe('connectors journey', () => {
  test('CONN-01 · Connectors shows the platform’s connectors on Base’s agent', async ({ page }) => {
    await page.goto(connectorsPage);
    await expect(page).toHaveTitle('Connectors · Base', { timeout: 30_000 });
    await expect(page.getByRole('heading', { level: 1, name: 'Connectors' })).toBeVisible();
    await expect.poll(async () => (await page.locator('#main-content').innerText()).length, { timeout: 60_000 }).toBeGreaterThan(200);
    await expectSoundAt412(page, '[data-slot=page-header]');
    // The catalogue the panel draws is the platform's own.
    const me = await usernameOf(page);
    const listed = await asUser(page, 'GET', `/api/ai-mentor/orgs/${platformKey}/users/${me}/mcp-servers/?limit=5`);
    expect(listed.status).toBe(200);
  });

  test('CONN-02 · the catalogue searches its connectors', async ({ page }) => {
    await page.goto(connectorsPage);
    const search = page.locator('#main-content').getByRole('searchbox').or(page.locator('#main-content input[type="text"][placeholder*="earch" i]')).first();
    await expect(search).toBeVisible({ timeout: 60_000 });
    await search.fill('zzz-e2e-no-such-connector');
    await expect(page.locator('#main-content').getByText(/no .*(found|match|connectors)/i).first()).toBeVisible({ timeout: 30_000 });
  });

  test('CONN-03 · a connector’s page says what it does, whether it is connected, and offers Connect', async ({ page }) => {
    await page.goto(connectorsPage);
    const main = page.locator('#main-content');
    await expect(main.getByRole('tab', { name: 'Featured' })).toBeVisible({ timeout: 60_000 });
    await main.getByRole('button', { name: 'Configure' }).first().click();
    const dialog = page.getByRole('dialog', { name: 'Configure MCP Connector' });
    await expect(dialog).toBeVisible({ timeout: 30_000 });
    await expect(dialog.getByPlaceholder('Enter connector name')).not.toHaveValue('');
    await expect(dialog.getByText(/^(Not Connected|Connected)$/)).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Connect', exact: true })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
  });
  test.fixme('CONN-04 · a sign-in connector signs in to its tool and comes back connected', async () => {});
  test.fixme('CONN-05 · a key connector checks its key, and a wrong one is named beside the field', async () => {});
  test('CONN-06 · Add Connector takes a name and an address, and the connector joins the catalogue on Base’s agent', async ({ page }) => {
    test.setTimeout(3 * 60_000);
    await page.goto(connectorsPage);
    const main = page.locator('#main-content');
    const name = `E2E connector ${Date.now()}`;
    const id = await addConnector(page, name);
    try {
      await main.getByRole('tab', { name: 'Directory' }).click();
      await main.getByPlaceholder('Search by name...').fill(name);
      await expect(main.getByRole('switch', { name: `${name} enabled` })).toHaveAttribute('aria-checked', 'true', { timeout: 30_000 });
    } finally {
      await removeConnector(page, id);
    }
  });
  test.fixme('CONN-07 · a connected connector given to Base’s agent is usable in its next request', async () => {});
  test('CONN-08 · removing a connector asks first, and afterwards the platform no longer lists it', async ({ page }) => {
    test.setTimeout(3 * 60_000);
    await page.goto(connectorsPage);
    const main = page.locator('#main-content');
    const name = `E2E connector ${Date.now()}`;
    const id = await addConnector(page, name);
    try {
      await main.getByRole('tab', { name: 'Directory' }).click();
      await main.getByPlaceholder('Search by name...').fill(name);
      await expect(main.getByText(name, { exact: true })).toBeVisible({ timeout: 30_000 });
      // The SDK's own handle on this connector's Delete: the search narrows the list a moment after it is typed.
      const remove = main.getByTestId(`mcp-connector-delete-${id}`);
      await remove.click();
      const confirm = page.getByRole('alertdialog').or(page.getByRole('dialog')).filter({ hasText: 'Remove Connector' });
      await expect(confirm).toContainText(`Are you sure you want to remove ${name}?`);
      // Cancel keeps it.
      await confirm.getByRole('button', { name: 'Cancel' }).click();
      await expect(main.getByText(name, { exact: true })).toBeVisible();
      await remove.click();
      const [gone] = await Promise.all([
        page.waitForResponse((r) => r.request().method() === 'DELETE' && r.url().includes(`/mcp-servers/${id}/`)),
        confirm.getByRole('button', { name: 'Delete', exact: true }).click(),
      ]);
      expect(gone.status()).toBe(204);
      await expect(main.getByText(name, { exact: true })).toHaveCount(0, { timeout: 30_000 });
    } finally {
      await removeConnector(page, id);
    }
  });
});

test.describe('connectors journey: a member', () => {
  test.skip(!process.env.PLAYWRIGHT_MEMBER_USERNAME, 'no member account in e2e/.env.development: pnpm e2e:accounts creates one');
  test.use({
    storageState: async ({ browserName }, use) => {
      await use(`playwright/.auth/member-${browserName}.json`);
    },
  });

  test('CONN-09 · a member is told connecting needs an admin, and the platform refuses the change', async ({ page }) => {
    await page.goto(connectorsPage);
    await expect(page.getByRole('heading', { name: 'Building here needs an admin' })).toBeVisible({ timeout: 30_000 });
    const me = await usernameOf(page);
    const added = await asUser(page, 'POST', `/api/ai-mentor/orgs/${platformKey}/users/${me}/mcp-servers/`, {
      name: 'E2E refused',
      url: 'https://example.invalid/mcp',
    });
    expect([401, 403]).toContain(added.status);
  });
});
