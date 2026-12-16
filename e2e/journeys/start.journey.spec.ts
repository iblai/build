import { test, expect, appHost as root, platformKey, settleAuth } from './helpers';
import type { Page } from '@playwright/test';
import { submitLogin } from '../login';
import { composer, description, platformsAre } from './build-helpers';

/**
 * Start journey — base.iblai.me, signed out: describe an app, sign in, and find it waiting in a
 * new project on a platform where you are an admin (spec 001: START-01 to START-07). START-02 signs
 * in live as the admin test account. No test account is an admin of two platforms, or of `main`
 * alone, so START-03 and START-04 answer the platforms list as the platform would for one.
 * START-06 and START-07 leave base.iblai.me by its link, as a signed-in builder does.
 */
// The landing page is public; projects live under the platform, named here for the ledger.
const appHost = `${root}/platform/${platformKey}`;

/** Types a description on the landing page and starts it. */
async function describeOnLanding(page: Page, text: string) {
  await page.goto(`${root}/`);
  await page.getByLabel('What do you want to build?').fill(text);
  await page.getByRole('button', { name: 'Start building' }).click();
}

test.describe('start journey: signed out', () => {
  // A visitor: no session, so none of the signed-in journeys' settling.
  test.use({ storageState: { cookies: [], origins: [] }, settled: async ({ page: _page }, use) => use() });
  test.setTimeout(5 * 60_000);

  test('START-01 · base.iblai.me says what Base does and offers the box, under its own title, signed out', async ({ page }) => {
    await page.goto(`${root}/`);
    await expect(page).toHaveTitle('Describe an app · Base');
    await expect(page.getByRole('heading', { level: 1, name: 'Describe an app. Base builds it.' })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText(/An ibl\.ai agent builds your app on your ibl\.ai platform/)).toBeVisible();
    await expect(page.getByLabel('What do you want to build?')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
    // Still signed out, still here: the page asks nothing of a visitor until they start.
    await page.waitForTimeout(2_000);
    expect(new URL(page.url()).pathname).toBe('/');
  });

  test('START-02 · a description typed signed out waits in a new project after sign-in in the same tab, started with one action', async ({ page }) => {
    const text = description('a booking page for a small yoga studio');
    await describeOnLanding(page, text);
    await page.waitForURL((url) => !url.href.startsWith(root), { timeout: 60_000 });
    await submitLogin(page, process.env.PLAYWRIGHT_USERNAME!, process.env.PLAYWRIGHT_PASSWORD!);
    // Back in Base: on to the one platform the admin builds on, and straight into the project.
    await page.waitForURL(/\/platform\/[^/]+\/projects\/\d+/, { timeout: 180_000 });
    expect(page.url()).toContain(`/platform/${platformKey}/projects/`);
    await expect(composer(page)).toHaveValue(text, { timeout: 60_000 });
    await expect(page.getByText(/Your description is in the chat below\. Send it/)).toBeVisible();
  });

  test('START-05 · a description started signed out is back in the box when the visitor returns without signing in', async ({ page }) => {
    const text = description('a page for a bakery’s weekly bread');
    await describeOnLanding(page, text);
    await page.waitForURL((url) => !url.href.startsWith(root), { timeout: 60_000 });
    await page.goto(`${root}/`);
    await expect(page.getByLabel('What do you want to build?')).toHaveValue(text, { timeout: 30_000 });
  });
});

test.describe('start journey: signed in', () => {
  test.setTimeout(5 * 60_000);

  test('START-03 · an admin of several platforms chooses where to build before the project starts, and is never offered main', async ({ page }) => {
    await settleAuth(page);
    await platformsAre(page, [
      { key: 'main', platform_name: 'ibl.ai', is_admin: true },
      { key: platformKey, platform_name: 'The test platform', is_admin: true },
      { key: 'e2e-second-platform', platform_name: 'A second platform', is_admin: true },
    ]);
    const projects: string[] = [];
    page.on('request', (request) => {
      if (request.method() === 'POST' && /\/users\/[^/]+\/projects\/$/.test(request.url())) projects.push(request.url());
    });
    const text = description('a page that says hello');
    await describeOnLanding(page, text);
    await expect(page.getByRole('heading', { name: 'Which platform do you build on?' })).toBeVisible({ timeout: 60_000 });
    const choices = page.getByRole('main').getByRole('button');
    await expect(choices).toHaveCount(2);
    await expect(page.getByRole('button', { name: /^ibl\.ai/ })).toHaveCount(0);
    expect(projects).toEqual([]);
    await page.getByRole('button', { name: /^The test platform/ }).click();
    await page.waitForURL(/\/platform\/[^/]+\/projects\/\d+/, { timeout: 180_000 });
    expect(page.url()).toContain(`/platform/${platformKey}/projects/`);
    await expect(composer(page)).toHaveValue(text, { timeout: 60_000 });
    for (const url of projects) expect(url).toContain(`/orgs/${platformKey}/`);
  });

  test('START-04 · with no platform but main, Base offers a free platform, asks for the sign-in email at checkout, and builds nothing', async ({ page }) => {
    await settleAuth(page);
    await platformsAre(page, [{ key: 'main', platform_name: 'ibl.ai', is_admin: true }]);
    const posts: string[] = [];
    page.on('request', (request) => {
      if (request.method() === 'POST' && /\/api\/ai-mentor\//.test(request.url())) posts.push(request.url());
    });
    await describeOnLanding(page, description('a page that says hello'));
    await expect(page.getByRole('heading', { name: 'Building needs a platform of your own' })).toBeVisible({ timeout: 60_000 });
    const offer = page.getByRole('link', { name: 'Create a platform on the free plan' });
    const href = new URL((await offer.getAttribute('href'))!);
    expect(href.pathname).toMatch(/\/api\/service\/stripe\/checkout\/redirect\/credits-free-plan\/$/);
    expect(href.searchParams.get('redirect_url')).toMatch(/\/login\?app=custom&redirect-to=/);
    await expect(page.getByText('At checkout, use the email you sign in with, so the new platform is yours.')).toBeVisible();
    expect(posts).toEqual([]);
    expect(page.url().startsWith(`${root}/start`)).toBe(true);
    expect(page.url()).not.toContain('/platform/main');
    expect(appHost).toContain(platformKey);
  });

  test('START-06 · from base.iblai.me, an admin whose browser kept no platforms list reaches their platform, never the free plan', async ({ page }) => {
    await settleAuth(page);
    await page.goto(`${root}/`);
    // As a sign-in leaves it: the browser keeps no list of the user's platforms.
    await page.evaluate(() => localStorage.removeItem('tenants'));
    await page.getByRole('link', { name: 'Your projects' }).click();
    await page.waitForURL(new RegExp(`/platform/${platformKey}(/|\\?|$)`), { timeout: 60_000 });
    await expect(page.getByRole('heading', { name: 'Building needs a platform of your own' })).toHaveCount(0);
  });

  test('START-07 · a platforms list that doesn’t load is named at /start with Try again, never taken for no platform', async ({ page }) => {
    await settleAuth(page);
    await page.goto(`${root}/`);
    let refuse = true;
    await page.route(/\/api\/core\/users\/platforms\//, (route) => (refuse ? route.fulfill({ status: 503, json: { detail: 'unavailable' } }) : route.fallback()));
    await page.getByRole('link', { name: 'Your projects' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Where to build' })).toBeVisible({ timeout: 60_000 });
    await expect(page.getByRole('alert')).toContainText('Your platforms didn’t load.');
    await expect(page.getByRole('link', { name: 'Create a platform on the free plan' })).toHaveCount(0);
    refuse = false;
    await page.getByRole('button', { name: 'Try again' }).click();
    await page.waitForURL(new RegExp(`/platform/${platformKey}(/|\\?|$)`), { timeout: 60_000 });
  });
});
