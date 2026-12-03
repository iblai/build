import { test, expect, appHost as root, platformKey, navItem } from './helpers';

/**
 * Admin journey — the admin cluster exists only for org admins in Admin mode:
 * Users (with invitations), Analytics, Billing, Memory and Organization. Skips cleanly when the test account is a plain member.
 */
// Every page lives under the platform, named here so the ledger sees the path.
const appHost = `${root}/platform/${platformKey}`;

/** The fixture in ./helpers has settled the home page; read the admin flag off it. */
async function isAdmin(page: import('@playwright/test').Page) {
  await page.waitForFunction(() => !!window.localStorage.getItem('tenants'), { timeout: 30_000 });
  // waitForFunction rather than evaluate: the service worker can still reload
  // the page here, and a bare evaluate dies with "execution context destroyed".
  const result = await page.waitForFunction(
    () => {
      try {
        const tenants = JSON.parse(localStorage.getItem('tenants') ?? '[]');
        const key = localStorage.getItem('app_tenant');
        return { value: !!tenants.find((t: any) => t.key === key)?.is_admin };
      } catch {
        return { value: false };
      }
    },
    { timeout: 30_000 },
  );
  return (await result.jsonValue()).value;
}

test.describe('admin journey', () => {
  test('D1 · admin links appear in Admin mode and disappear in User mode', async ({ page }) => {
    test.skip(!(await isAdmin(page)), 'test account is not an org admin');
    // The sidebar's Admin section opens from its own button, like any section.
    const adminSection = navItem(page, 'Admin');
    const expand = async () => {
      if ((await adminSection.getAttribute('aria-expanded')) !== 'true') await adminSection.click();
    };
    await expand();
    await expect(navItem(page, 'Users')).toBeVisible();
    await expect(navItem(page, 'Organization')).toBeVisible();
    await page.getByRole('switch', { name: /admin mode/i }).click();
    await expect(adminSection).toHaveCount(0);
    await expect(navItem(page, 'Users')).toHaveCount(0);
    await page.getByRole('switch', { name: /admin mode/i }).click();
    await expand();
    await expect(navItem(page, 'Users')).toBeVisible();
  });

  test('D2 · /admin/users hosts the Management surface and the invite actions', async ({ page }) => {
    test.skip(!(await isAdmin(page)), 'test account is not an org admin');
    await page.goto(`${appHost}/admin/users`);
    await expect(page.getByRole('button', { name: 'Invite user' })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole('button', { name: 'Pending invites' })).toBeVisible();
    // Those two buttons are ours, so they prove nothing about the SDK panel —
    // assert on what <Account targetTab="management"> itself renders. Passing
    // `enableRbac` without `rbacPermissions` silently empties this whole panel
    // while the buttons above stay green (see components/admin/account-panel.tsx).
    await expect(page.getByRole('tab', { name: 'Users' })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole('tab', { name: 'Roles' })).toBeVisible();
    await expect(page.getByRole('columnheader', { name: 'Email' })).toBeVisible();
  });

  test('D3 · /admin/analytics renders the tab strip', async ({ page }) => {
    test.skip(!(await isAdmin(page)), 'test account is not an org admin');
    await page.goto(`${appHost}/admin/analytics`);
    await expect(page.getByText(/overview/i).first()).toBeVisible({ timeout: 30_000 });
  });

  test('D4 · /admin/organization shows the app settings form', async ({ page }) => {
    test.skip(!(await isAdmin(page)), 'test account is not an org admin');
    await page.goto(`${appHost}/admin/organization`);
    await expect(page.getByText('App settings')).toBeVisible({ timeout: 30_000 });
    await expect(page.getByLabel('App name')).toBeVisible();
  });

});
