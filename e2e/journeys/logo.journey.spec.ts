import { test, expect, appHost as root, platformKey } from './helpers';
import type { Page } from '@playwright/test';

/**
 * Logo journey — the platform's own logo top left, named by the platform, linking to its Home,
 * for a member and in a phone's menu too; its name when the image cannot load; ibl.ai's where no
 * platform is chosen (spec 004: LOGO-01 to LOGO-08).
 */
// Every page lives under the platform, named here so the ledger sees the path.
const appHost = `${root}/platform/${platformKey}`;
const logo = (page: Page) => page.locator('[data-sidebar="sidebar"]').first().getByRole('link').first();

test.describe('logo journey', () => {
  test('LOGO-01 · the top-left logo is the platform’s, named by the platform, linking to its Home', async ({ page }) => {
    for (const path of ['', '/projects', '/settings/platform']) {
      await page.goto(`${appHost}${path}`);
      const img = logo(page).locator('img');
      await expect(img, path || '/').toHaveAttribute('src', new RegExp(`/api/core/orgs/${platformKey}/logo/$`), { timeout: 30_000 });
      await expect(img).not.toHaveAttribute('alt', 'ibl.ai');
      await expect(logo(page)).toHaveAttribute('href', `/platform/${platformKey}`);
      await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.naturalWidth), { timeout: 30_000 }).toBeGreaterThan(0);
    }
  });

  test('LOGO-02 · whatever logo the platform answers with is drawn, named by the platform', async ({ page }) => {
    // A platform with no upload answers with ibl.ai's: the image its endpoint sends is the logo, whichever it is.
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="40"><rect width="120" height="40" fill="#0058cc"/></svg>';
    await page.route(/\/api\/core\/orgs\/[^/]+\/logo\//, (route) => route.fulfill({ contentType: 'image/svg+xml', body: svg }));
    await page.goto(appHost);
    const img = logo(page).locator('img');
    await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.naturalWidth), { timeout: 30_000 }).toBe(120);
    const name = await page.evaluate(
      (key) => (JSON.parse(localStorage.getItem('tenants') ?? '[]') as { key: string; platform_name?: string }[]).find((t) => t.key === key)?.platform_name || key,
      platformKey,
    );
    await expect(img).toHaveAttribute('alt', name);
  });

  test('LOGO-04 · the logo fits its slot whole, keeping its proportions', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(appHost);
    const img = logo(page).locator('img');
    await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.naturalWidth), { timeout: 30_000 }).toBeGreaterThan(0);
    const { natural, drawn, slot } = await img.evaluate((el: HTMLImageElement) => {
      const box = el.getBoundingClientRect();
      const link = el.parentElement!.getBoundingClientRect();
      return { natural: el.naturalWidth / el.naturalHeight, drawn: box.width / box.height, slot: box.height <= link.height && box.width <= link.width };
    });
    expect(slot).toBe(true);
    expect(Math.abs(natural - drawn)).toBeLessThan(0.05);
  });

  test('LOGO-05 · on a 412 px phone the menu shows the platform’s logo, fitted to its slot', async ({ page }) => {
    await page.setViewportSize({ width: 412, height: 915 });
    await page.goto(appHost);
    await page.getByRole('button', { name: /toggle sidebar/i }).click();
    const sheet = page.getByRole('dialog', { name: 'Sidebar' });
    const img = sheet.getByRole('link').first().locator('img');
    await expect(img).toHaveAttribute('src', new RegExp(`/api/core/orgs/${platformKey}/logo/$`), { timeout: 30_000 });
    await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.naturalWidth), { timeout: 30_000 }).toBeGreaterThan(0);
    const { natural, drawn, height, inside } = await img.evaluate((el: HTMLImageElement) => {
      const box = el.getBoundingClientRect();
      const slot = el.parentElement!.getBoundingClientRect();
      return { natural: el.naturalWidth / el.naturalHeight, drawn: box.width / box.height, height: box.height, inside: box.width <= slot.width && box.right <= innerWidth };
    });
    expect(height).toBeLessThanOrEqual(32);
    expect(inside).toBe(true);
    expect(Math.abs(natural - drawn)).toBeLessThan(0.05);
  });

  test('LOGO-06 · another platform’s pages show that platform’s logo', async ({ page }) => {
    const other = process.env.PLAYWRIGHT_SECOND_PLATFORM;
    test.skip(!other, 'the admin test account is an admin of one platform: set PLAYWRIGHT_SECOND_PLATFORM to a second one it administers');
    await page.goto(appHost);
    await expect(logo(page).locator('img')).toHaveAttribute('src', new RegExp(`/api/core/orgs/${platformKey}/logo/$`), { timeout: 30_000 });
    await page.goto(`${root}/platform/${other}`);
    await expect(logo(page).locator('img')).toHaveAttribute('src', new RegExp(`/api/core/orgs/${other}/logo/$`), { timeout: 30_000 });
    await expect(logo(page)).toHaveAttribute('href', `/platform/${other}`);
  });

  test('LOGO-07 · when the logo cannot load, the platform’s name stands in, never ibl.ai’s logo', async ({ page }) => {
    await page.route(/\/api\/core\/orgs\/[^/]+\/logo\//, (route) => route.abort());
    await page.goto(appHost);
    await expect(logo(page)).toBeVisible({ timeout: 30_000 });
    await expect(logo(page).locator('img')).toHaveCount(0);
    await expect(logo(page)).not.toHaveText('');
    await expect(logo(page)).not.toHaveText('ibl.ai');
  });

  test('LOGO-08 · the landing page, with no platform chosen, keeps ibl.ai’s logo', async ({ page }) => {
    await page.goto(`${root}/`);
    await expect(page.locator('header').getByRole('img', { name: 'ibl.ai' })).toBeVisible({ timeout: 30_000 });
  });
});

test.describe('logo journey: a member', () => {
  test.skip(!process.env.PLAYWRIGHT_MEMBER_USERNAME, 'no member account in e2e/.env.development: pnpm e2e:accounts creates one');
  test.use({
    storageState: async ({ browserName }, use) => {
      await use(`playwright/.auth/member-${browserName}.json`);
    },
  });

  test('LOGO-03 · a member sees the same platform logo', async ({ page }) => {
    for (const path of ['', '/profile']) {
      await page.goto(`${appHost}${path}`);
      const img = logo(page).locator('img');
      await expect(img, path || '/').toHaveAttribute('src', new RegExp(`/api/core/orgs/${platformKey}/logo/$`), { timeout: 30_000 });
      await expect(img).not.toHaveAttribute('alt', 'ibl.ai');
      await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.naturalWidth), { timeout: 30_000 }).toBeGreaterThan(0);
    }
  });
});
