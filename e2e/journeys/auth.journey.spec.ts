import { test, expect, appHost as root, platformKey } from './helpers';

// Every page lives under the platform, named here so the ledger sees the path.
const platformHost = `${root}/platform/${platformKey}`;

/**
 * Auth journey — verifies the SSO authentication flow.
 *
 * Requires auth.setup.ts to have run first (via the "setup" dependency).
 * The setup saves browser storage state so the user is already logged in.
 */
test.describe('auth journey', () => {
  test('A1 · an authenticated user reaches a page of their platform', async ({ page }) => {
    await page.goto(`${platformHost}/profile`);

    // The session holds: no detour through the sign-in app.
    await page.waitForURL((url) => url.href.startsWith(platformHost + '/'), {
      timeout: 15_000,
    });
    await expect(page).toHaveURL(new RegExp(`^${platformHost}/profile`));
  });

  test('A2 · auth tokens are stored in localStorage', async ({ page }) => {
    const appHost = `${platformHost}/profile`;

    await page.goto(appHost);

    // Wait for the app to finish loading (avoid networkidle — WebKit keeps connections open)
    await page.waitForLoadState('domcontentloaded', { timeout: 15_000 });
    // Give the app a moment to restore localStorage from storage state
    await page.waitForFunction(() => !!window.localStorage.getItem('axd_token'), {
      timeout: 10_000,
    });

    // ibl.ai auth tokens should be present after login
    const axdToken = await page.evaluate(() =>
      window.localStorage.getItem('axd_token'),
    );
    expect(axdToken).toBeTruthy();

    const userData = await page.evaluate(() =>
      window.localStorage.getItem('userData'),
    );
    expect(userData).toBeTruthy();

    const parsed = JSON.parse(userData!);
    expect(parsed).toHaveProperty('user_nicename');
  });
});