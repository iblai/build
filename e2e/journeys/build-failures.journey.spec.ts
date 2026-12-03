import { test, expect, appHost as root, platformKey } from './helpers';

/**
 * Build failures journey — how a request or a version goes wrong, and that Base says so with the
 * next step (spec 001: BUILD-07 to BUILD-11, BUILD-13, BUILD-18). As the admin.
 */
// Every page lives under the platform, named here so the ledger sees the path.
const appHost = `${root}/platform/${platformKey}`;

test.describe('build failures journey', () => {
  test('BUILD-13 · an empty or too-long description starts nothing and is named beside the box', async ({ page }) => {
    await page.goto(appHost);
    const box = page.getByLabel('What do you want to build?');
    await expect(box).toBeVisible({ timeout: 30_000 });
    const start = page.getByRole('button', { name: 'Start building' });

    await start.click();
    await expect(page.getByRole('alert')).toHaveText('Describe the app first.');
    await expect(box).toHaveAttribute('aria-invalid', 'true');
    await expect(box).toHaveAccessibleDescription('Describe the app first.');

    await box.fill('x'.repeat(4001));
    await start.click();
    await expect(page.getByRole('alert')).toHaveText('Keep it under 4,000 characters. This one has 4,001.');
    await expect(page).toHaveURL((url) => url.pathname === `/platform/${platformKey}`);

    await box.fill('a page');
    await expect(page.getByRole('alert')).toHaveCount(0);
  });
});
