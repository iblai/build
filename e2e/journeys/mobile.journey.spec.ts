import { type Page } from '@playwright/test';
import { test, expect, appHost as root, platformKey, navItem } from './helpers';

/**
 * Mobile journey — the app on a phone-sized viewport (the `mobile` project, a
 * Pixel 7 on the chromium sign-in). Runs as the admin, who starts in Admin mode.
 */
// Every page lives under the platform, named here so the ledger sees the path.
const appHost = `${root}/platform/${platformKey}`;

// Every page but the SSO landing, which only a sign-in reaches.
const PAGES = [
  '/profile', '/account', '/notifications',
  '/admin/users', '/admin/analytics', '/admin/analytics/users', '/admin/analytics/topics', '/admin/analytics/transcripts',
  '/admin/analytics/financial', '/admin/analytics/reports', '/admin/billing', '/admin/memory', '/admin/organization',
];

/** The document is never wider than the phone: nothing scrolls sideways. */
async function expectNoSidewaysOverflow(page: Page) {
  // Soft wait: a live chat connection may keep the network busy.
  await page.waitForLoadState('networkidle', { timeout: 15_000 }).catch(() => {});
  const [scroll, client] = await page.evaluate(() => [
    document.documentElement.scrollWidth,
    document.documentElement.clientWidth,
  ]);
  expect(scroll, `${page.url()} is wider than the viewport`).toBeLessThanOrEqual(client);
}

test.describe('mobile journey', () => {
  test('P1 · a phone shows every page without sideways overflow', async ({ page }) => {
    test.setTimeout(360_000);
    for (const path of PAGES) {
      await page.goto(`${appHost}${path}`);
      await expect(page).toHaveURL((url) => url.pathname === `/platform/${platformKey}${path}`, { timeout: 15_000 });
      await expectNoSidewaysOverflow(page);
    }
  });

  test('P2 · the drawer reaches Profile', async ({ page }) => {
    await page.goto(`${appHost}/notifications`);
    await page.getByRole('button', { name: /toggle sidebar/i }).click();
    await navItem(page, 'Profile').click();
    await expect(page).toHaveURL((url) => url.pathname.endsWith('/profile'), { timeout: 15_000 });
  });
});
