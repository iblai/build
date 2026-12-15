import { test, expect, appHost as root, platformKey, settleAuth } from './helpers';
import type { Page } from '@playwright/test';
import { asUser, setOnboarded, usernameOf } from './build-helpers';
import { expectAxeClean, expectSoundAt412 } from './a11y';

/**
 * Onboarding journey — name, role and company size once per user, each skippable (spec 002:
 * ONB-01 to ONB-08). Runs as the second admin, whose onboarding key it removes first and sets
 * again at the end, so the other journeys never meet the dialog.
 */
// Every page lives under the platform, named here so the ledger sees the path.
const appHost = `${root}/platform/${platformKey}`;

// The second admin's session: the project's own storage state is the first admin's.
const admin2 = (browserName: string) => `playwright/.auth/admin2-${browserName}.json`;

test.describe.configure({ mode: 'serial' });
test.skip(!process.env.PLAYWRIGHT_ADMIN2_USERNAME, 'no second admin in e2e/.env.development: pnpm e2e:accounts creates one');
test.use({
  storageState: async ({ browserName }, use) => {
    await use(admin2(browserName));
  },
});

const dialog = (page: Page) => page.getByRole('dialog', { name: 'Welcome to Base' });

/** The name the account holds, as the platform answers for it. */
async function accountName(page: Page) {
  const { status, body } = await asUser(page, 'GET', `/api/core/users/metadata/proxy/?username=${encodeURIComponent(await usernameOf(page))}`);
  expect(status).toBe(200);
  return String(body?.name ?? '').trim();
}

async function answers(page: Page) {
  const { body } = await asUser(page, 'GET', `/api/core/users/platform-metadata/?platform_key=${platformKey}`);
  return (body?.metadata?.apps?.base ?? {}) as Record<string, unknown>;
}

async function fresh(page: Page) {
  await page.goto(appHost);
  await settleAuth(page);
  await setOnboarded(page, false);
  // settleAuth ends on Profile; onboarding is asked on Home.
  await page.goto(appHost);
  await expect(dialog(page)).toBeVisible({ timeout: 30_000 });
}

test.describe('onboarding journey', () => {
  // Each test signs in afresh, and settleAuth waits up to 15 s for the address to settle.
  test.setTimeout(90_000);
  test.afterAll(async ({ browser, browserName }) => {
    const page = await browser.newPage({ storageState: admin2(browserName) });
    await page.goto(appHost);
    await setOnboarded(page, true);
    await page.close();
  });

  test('ONB-05 · an empty or too-long name is named beside the field and nothing is saved', async ({ page }) => {
    await fresh(page);
    // The field opens on the account's name (ONB-09): emptied, it is refused.
    await dialog(page).getByLabel('Your full name').fill('');
    await dialog(page).getByRole('button', { name: 'Continue' }).click();
    await expect(dialog(page).getByRole('alert')).toHaveText('Type your name, or skip this step.');
    await dialog(page).getByLabel('Your full name').fill('x'.repeat(256));
    await dialog(page).getByRole('button', { name: 'Continue' }).click();
    await expect(dialog(page).getByRole('alert')).toHaveText('Keep it under 255 characters.');
    await expect(dialog(page).getByText('Step 1 of 3')).toBeVisible();
    expect((await answers(page)).onboardingDone).toBeUndefined();
  });

  test('ONB-06 · a save the platform refuses is named with a retry, keeping what was typed', async ({ page }) => {
    await fresh(page);
    let fail = true;
    // The SDK saves the name on the account (data-layer 2.1.0: PATCH …/api/user/v1/accounts/<username>).
    await page.route(/\/api\/user\/v1\/accounts\/[^/?]+(\?|$)/, (route) =>
      fail && route.request().method() === 'PATCH' ? route.fulfill({ status: 503, body: '' }) : route.continue(),
    );
    // A name the account doesn't hold yet: an unchanged one writes nothing (ONB-09).
    const typed = `Grace Hopper ${Date.now() % 1000}`;
    await dialog(page).getByLabel('Your full name').fill(typed);
    await dialog(page).getByRole('button', { name: 'Continue' }).click();
    const alert = dialog(page).getByRole('alert');
    await expect(alert).toContainText('Your answers weren’t saved.', { timeout: 30_000 });
    await expect(dialog(page).getByLabel('Your full name')).toHaveValue(typed);
    fail = false;
    await alert.getByRole('button', { name: 'Try again' }).click();
    await expect(dialog(page).getByText('Step 2 of 3')).toBeVisible({ timeout: 30_000 });

    // The last save, of the role, the size and the done mark: refused, the dialog stays with what was picked.
    let failLast = true;
    await page.route(/\/api\/core\/users\/platform-metadata\//, (route) =>
      failLast && route.request().method() === 'PATCH' ? route.fulfill({ status: 500, json: { detail: 'e2e' } }) : route.continue(),
    );
    await dialog(page).getByRole('button', { name: 'Designer', exact: true }).click();
    await dialog(page).getByRole('button', { name: 'Continue' }).click();
    await dialog(page).getByRole('button', { name: '2–9', exact: true }).click();
    await dialog(page).getByRole('button', { name: 'Finish' }).click();
    await expect(alert).toContainText('Your answers weren’t saved.', { timeout: 60_000 });
    await expect(dialog(page).getByText('Step 3 of 3')).toBeVisible();
    await expect(dialog(page).getByRole('button', { name: '2–9', exact: true })).toHaveAttribute('aria-pressed', 'true');
    expect((await answers(page)).onboardingDone).toBeUndefined();
    failLast = false;
    await alert.getByRole('button', { name: 'Try again' }).click();
    await expect(dialog(page)).toHaveCount(0, { timeout: 30_000 });
    expect(await answers(page)).toMatchObject({ onboardingDone: true, role: 'designer', companySize: '2-9' });
  });

  test('ONB-09 · the name step opens on the account’s name, and going on unchanged writes nothing', async ({ page }) => {
    await fresh(page);
    const held = await accountName(page);
    expect(held).not.toBe('');
    await expect(dialog(page).getByLabel('Your full name')).toHaveValue(held);
    const writes: string[] = [];
    page.on('request', (request) => {
      if (request.method() !== 'GET' && /\/accounts\/|\/users\/metadata\//.test(request.url())) writes.push(request.method());
    });
    await dialog(page).getByRole('button', { name: 'Continue' }).click();
    await expect(dialog(page).getByText('Step 2 of 3')).toBeVisible({ timeout: 30_000 });
    expect(writes).toEqual([]);
  });

  test('ONB-01 · the first signed-in page asks name, then role, then company size, step by step', async ({ page }) => {
    await fresh(page);
    await expect(dialog(page).getByText('Step 1 of 3')).toBeVisible();
    await expectSoundAt412(page, '[role=dialog]');
    await dialog(page).getByLabel('Your full name').fill('Grace Hopper');
    await dialog(page).getByRole('button', { name: 'Continue' }).click();
    await expect(dialog(page).getByText('Step 2 of 3')).toBeVisible({ timeout: 30_000 });
    await expectAxeClean(page, '[role=dialog]');
    for (const role of ['Founder', 'Product', 'Designer', 'Engineer', 'Consultant', 'Marketing or sales', 'Operations', 'Other'])
      await expect(dialog(page).getByRole('button', { name: role, exact: true })).toBeVisible();
    await dialog(page).getByRole('button', { name: 'Operations', exact: true }).click();
    await dialog(page).getByRole('button', { name: 'Continue' }).click();
    await expect(dialog(page).getByText('Step 3 of 3')).toBeVisible();
    await expectAxeClean(page, '[role=dialog]');
    for (const size of ['Just me', '2–9', '10–99', '100–999', '1,000 or more'])
      await expect(dialog(page).getByRole('button', { name: size, exact: true })).toBeVisible();
    await dialog(page).getByRole('button', { name: '10–99', exact: true }).click();
    await dialog(page).getByRole('button', { name: 'Finish' }).click();
    await expect(dialog(page)).toHaveCount(0, { timeout: 30_000 });
  });

  test('ONB-03 · finished onboarding is not asked again, in another browser either, and the platform holds the answers', async ({ browser, browserName }) => {
    const other = await browser.newContext({ storageState: admin2(browserName) });
    const page = await other.newPage();
    await page.goto(appHost);
    await expect(page.getByLabel('What do you want to build?')).toBeVisible({ timeout: 30_000 });
    await page.waitForTimeout(3_000);
    await expect(dialog(page)).toHaveCount(0);
    expect(await answers(page)).toMatchObject({ onboardingDone: true, role: 'operations', companySize: '10-99' });
    await other.close();
  });

  test('ONB-04 · Home greets by the first word of the name given at onboarding', async ({ page }) => {
    await page.goto(appHost);
    await expect(page.getByRole('heading', { level: 1, name: 'What are we building, Grace?' })).toBeVisible({ timeout: 30_000 });
  });

  test('ONB-08 · the role picked at onboarding puts its templates first', async ({ page }) => {
    await page.goto(appHost);
    // Operations: the request tracker is the first template made for it.
    await expect(page.locator('#main-content').getByRole('listitem').getByRole('button').first()).toHaveAccessibleName(/^Request tracker\b/, { timeout: 30_000 });
  });

  test('ONB-02 · a skipped step keeps the answers before it, and Skip all ends onboarding for good', async ({ page }) => {
    await fresh(page);
    await dialog(page).getByRole('button', { name: 'Skip', exact: true }).click();
    await expect(dialog(page).getByText('Step 2 of 3')).toBeVisible();
    await dialog(page).getByRole('button', { name: 'Designer', exact: true }).click();
    await dialog(page).getByRole('button', { name: 'Skip all' }).click();
    await expect(dialog(page)).toHaveCount(0, { timeout: 30_000 });
    expect(await answers(page)).toMatchObject({ onboardingDone: true, role: 'designer' });
    await page.reload();
    await expect(page.getByLabel('What do you want to build?')).toBeVisible({ timeout: 30_000 });
    await expect(dialog(page)).toHaveCount(0);
  });

  test('ONB-07 · a description typed before sign-in still reaches its project after onboarding', async ({ page }) => {
    test.setTimeout(5 * 60_000);
    await fresh(page);
    await page.evaluate(() => sessionStorage.setItem('base:draft', 'E2E a page that says hello after onboarding'));
    await dialog(page).getByRole('button', { name: 'Skip all' }).click();
    await page.goto(`${appHost}?start=1`);
    await page.waitForURL(/\/projects\/\d+/, { timeout: 180_000 });
  });
});
