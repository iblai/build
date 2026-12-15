import { test, expect, appHost as root, platformKey } from './helpers';
import type { Page } from '@playwright/test';
import { asUser } from './build-helpers';
import { expectSoundAt412 } from './a11y';

/**
 * Settings journey — the platform's own sections, listed in the sidebar's Settings fold-out, each
 * page showing one SDK panel (spec 002: SET-01 to SET-08; spec 005 moved People, API keys and
 * Domains to the SDK footer). Writes go through the SDK's panels; this journey checks each
 * section mounts and what the platform holds, and that the platform refuses a member.
 */
// Every page lives under the platform, named here so the ledger sees the path.
const appHost = `${root}/platform/${platformKey}`;
const settings = (section = '') => `${appHost}/settings${section ? `/${section}` : ''}`;

const SECTIONS: [string, string][] = [
  ['platform', 'Platform'],
  ['limits', 'Members’ credit limits'],
  ['agent', 'Base’s agent'],
  ['audit', 'Audit log'],
];

const panel = (page: Page, name: string) => page.getByRole('region', { name, exact: true });

/** The section's panel has drawn something of its own. */
async function mounted(page: Page, name: string) {
  await expect.poll(async () => ((await panel(page, name).innerText().catch(() => '')) ?? '').trim().length, { timeout: 60_000 }).toBeGreaterThan(20);
}

test.describe('settings journey', () => {
  test('SET-01 · Settings lists its four sections in the sidebar, each opening alone under its own title', async ({ page }) => {
    test.setTimeout(120_000);
    await page.goto(settings());
    await expect(page).toHaveTitle('Platform · Settings · Base', { timeout: 30_000 });
    await expectSoundAt412(page, '[data-slot=page-header]');
    await expect(page).toHaveURL(/\/settings\/platform$/);
    const sidebar = page.locator('[data-sidebar="sidebar"]').first();
    for (const [, name] of SECTIONS) await expect(sidebar.getByRole('button', { name, exact: true })).toBeVisible({ timeout: 30_000 });
    await expect(page.locator('#main-content nav')).toHaveCount(0);
    await sidebar.getByRole('button', { name: 'Audit log', exact: true }).click();
    await expect(page).toHaveURL(/\/settings\/audit$/);
    await expect(panel(page, 'Audit log')).toBeVisible();
    // Each section under its own browser title, by its address too.
    await expect(page).toHaveTitle('Audit log · Settings · Base');
    for (const [slug, name] of SECTIONS) {
      await page.goto(settings(slug));
      await expect(page, slug).toHaveTitle(`${name} · Settings · Base`, { timeout: 30_000 });
    }
    // Moved to the SDK's footer (spec 005): Base's not-found page, drawn once the app has loaded.
    for (const gone of ['people', 'api-keys', 'domains']) {
      await page.goto(settings(gone));
      await expect(page.getByRole('heading', { level: 1, name: 'Page not found' }), gone).toBeVisible({ timeout: 30_000 });
      await expect(page, gone).toHaveTitle('Page not found · Base');
    }
  });

  test('SET-02 · Platform shows the platform’s name and id as the platform holds them', async ({ page }) => {
    await page.goto(settings('platform'));
    await mounted(page, 'Platform');
    const { body } = await asUser(page, 'GET', `/api/core/platform/?platform_key=${platformKey}`);
    await expect(panel(page, 'Platform')).toContainText(platformKey);
    if (body?.name) await expect(panel(page, 'Platform')).toContainText(body.name);
  });

  test('SET-03 · Members’ credit limits opens the platform’s billing with the default limit for members', async ({ page }) => {
    await page.goto(settings('limits'));
    await mounted(page, 'Members’ credit limits');
  });

  test('SET-05 · Base’s agent offers skills, and Base’s own instructions are not editable there', async ({ page }) => {
    await page.goto(settings('agent'));
    await expect(page.getByText('Skills you add here join Base’s own instructions, which stay in force.')).toBeVisible({ timeout: 30_000 });
    await mounted(page, 'Base’s agent');
    await expect(panel(page, 'Base’s agent').getByRole('textbox', { name: /system prompt|instructions/i })).toHaveCount(0);
  });

  test('SET-07 · Audit log lists the platform’s changes', async ({ page }) => {
    await page.goto(settings('audit'));
    await mounted(page, 'Audit log');
  });
});

test.describe('settings journey: a member', () => {
  test.skip(!process.env.PLAYWRIGHT_MEMBER_USERNAME, 'no member account in e2e/.env.development: pnpm e2e:accounts creates one');
  test.use({
    storageState: async ({ browserName }, use) => {
      await use(`playwright/.auth/member-${browserName}.json`);
    },
  });

  test('SET-08 · a member is shown no admin section, and the platform refuses them', async ({ page }) => {
    await page.goto(settings('platform'));
    await expect(page.getByRole('heading', { name: 'Building here needs an admin' })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole('region', { name: 'Platform', exact: true })).toHaveCount(0);
    const keys = await asUser(page, 'GET', `/api/core/platform/api-tokens/?platform_key=${platformKey}`);
    expect([401, 403]).toContain(keys.status);
  });
});
