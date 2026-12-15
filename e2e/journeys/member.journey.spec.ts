import { test, expect, appHost as root, platformKey, navItem } from './helpers';

/**
 * Member journey — what everyone sees after sign-in: the home page (a chat
 * with the app's agent, or the honest empty state), the agents browser, and
 * the profile with its app preferences. Never an admin link. What a member
 * meets out of credits is the credits journey's (CRED-13 to CRED-15).
 *
 * Signed in as the member test account (auth.setup.ts, "authenticate the member").
 */
// Every page lives under the platform, named here so the ledger sees the path.
const appHost = `${root}/platform/${platformKey}`;

test.skip(
  !process.env.PLAYWRIGHT_MEMBER_USERNAME || !process.env.PLAYWRIGHT_MEMBER_PASSWORD,
  'no member account in e2e/.env.development: pnpm e2e:accounts creates one',
);
// The member's session, saved per browser by auth.setup.ts.
test.use({
  storageState: async ({ browserName }, use) => {
    await use(`playwright/.auth/member-${browserName}.json`);
  },
});

test.describe('member journey', () => {
  test('M3 · the profile page carries the app preferences card', async ({ page }) => {
    await page.goto(`${appHost}/profile`);
    await expect(page.getByText('App preferences')).toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole('switch').first()).toBeVisible();
  });

  test('M4 · a member never sees admin links or the Admin mode switch', async ({ page }) => {
    await page.goto(`${appHost}/profile`);
    await expect(navItem(page, 'Profile')).toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole('switch', { name: /admin mode/i })).toHaveCount(0);
    await expect(navItem(page, 'Users')).toHaveCount(0);
    await expect(navItem(page, 'Billing')).toHaveCount(0);
    await page.goto(`${appHost}/admin/users`);
    await page.waitForURL((url) => url.pathname === `/platform/${platformKey}`, { timeout: 15_000 });
  });
});
