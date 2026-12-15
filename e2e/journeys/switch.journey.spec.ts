import type { BrowserContext, Page } from '@playwright/test';
import { test, expect, appHost as root, platformKey, settleAuth } from './helpers';
import { archiveIs, composer, deploysRefused, description, projectUrl, projectView, seedVersions, showsVersion, startProject, version } from './build-helpers';

/**
 * Switch journey — choosing another platform in the sign-in service's chooser, and the other open
 * Base tabs following (spec 008: SWITCH-01 to SWITCH-13). As the admin; SWITCH-04 as the member.
 *
 * The chooser is the sign-in service's page: here it only opens, and the journey finishes the
 * switch as the service does, by returning to `/sso-login-complete` with the signed-in session
 * (research.md R8). The test accounts have one platform Base builds on and ibl.ai's shared one, so
 * a switch lands on the same platform's Home (SWITCH-02, -03, -08) or on the shared one (the rest).
 */
// Every page lives under the platform, named here so the ledger sees the path.
const appHost = `${root}/platform/${platformKey}`;

/** ibl.ai's shared platform, the test accounts' other one. */
const MAIN = 'main';

/** The chooser's page, answered here: a tab that opens and is closed. */
async function stubChooser(context: BrowserContext) {
  await context.route(/\/me\?action=switch-tenant/, (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Choose a platform</title><p>e2e chooser</p>' }),
  );
}

/** Organizations, in the top bar's profile menu; returns the chooser's tab. */
async function chooseOrganizations(page: Page, tap = false) {
  const menu = page.getByRole('banner').getByRole('button', { name: 'More options' });
  await (tap ? menu.tap() : menu.click());
  const item = page.getByRole('menuitem', { name: 'Organizations' });
  const [chooser] = await Promise.all([page.waitForEvent('popup'), tap ? item.tap() : item.click()]);
  await chooser.waitForURL(/\/me\?/);
  return chooser;
}

/** What the sign-in service sends back once `tenant` is picked: these seven keys, in this order. */
const signInFor = (page: Page, tenant: string) =>
  page.evaluate((tenant) => {
    const keys = ['axd_token', 'axd_token_expires', 'userData', 'dm_token_expires', 'tenant', 'dm_token', 'edx_jwt_token'];
    return Object.fromEntries(keys.map((key) => [key, key === 'tenant' ? tenant : (localStorage.getItem(key) ?? '').trim()]));
  }, tenant);

/** The sign-in service's return to this tab; a failure never prints the address, which holds the session. */
async function signInReturn(page: Page, data: Record<string, string>) {
  await page.goto(`${root}/sso-login-complete?data=${encodeURIComponent(JSON.stringify(data))}`).catch(() => {
    throw new Error('the sign-in return did not load');
  });
  await page.waitForURL((url) => !url.pathname.startsWith('/sso-login'), { timeout: 30_000 }).catch(() => {
    throw new Error('the sign-in return stayed on /sso-login-complete');
  });
}

/**
 * A switch to `tenant` finished in `other`: Organizations, then the sign-in return. A storage
 * event fires only on a change, so `other` first holds its token padded, which the platform reads
 * the same; the return then writes the token the sign-in service would.
 */
async function switchElsewhere(other: Page, tenant: string) {
  const data = await signInFor(other, tenant);
  await other.evaluate(() => localStorage.setItem('dm_token', `${localStorage.getItem('dm_token')} `));
  const chooser = await chooseOrganizations(other);
  await chooser.close();
  await signInReturn(other, data);
}

/** Home, settled: the description box. */
async function home(page: Page) {
  await page.goto(appHost);
  await expect(page.getByLabel('What do you want to build?')).toBeVisible({ timeout: 30_000 });
}

/** A platform's name, as this tab's list of platforms knows it. */
const nameOf = (page: Page, key: string) =>
  page.evaluate((key) => {
    const list = JSON.parse(localStorage.getItem('tenants') ?? '[]') as { key: string; platform_name?: string }[];
    return list.find((t) => t.key === key)?.platform_name || key;
  }, key);

/** Every path this tab's page goes to from now on, each once in a row. */
function pathsOf(page: Page) {
  const paths: string[] = [];
  page.on('framenavigated', (frame) => {
    const path = new URL(frame.url()).pathname;
    if (frame === page.mainFrame() && paths.at(-1) !== path) paths.push(path);
  });
  return paths;
}

/** The shared platform's page, where Base says it doesn't build. */
const notHere = (page: Page) => page.getByRole('heading', { name: 'Base doesn’t build on this platform' });

const signedIn = (page: Page) => page.evaluate(() => !!(localStorage.getItem('axd_token') && localStorage.getItem('dm_token')));

test.describe('switch journey: the tab that switches', () => {
  test.setTimeout(3 * 60_000);
  test.beforeEach(async ({ context }) => stubChooser(context));

  test('SWITCH-01 · Organizations opens the sign-in service’s chooser in its own tab, and Base stays where it was', async ({ page }) => {
    await home(page);
    const at = page.url();
    const chooser = await chooseOrganizations(page);
    const url = new URL(chooser.url());
    expect(url.pathname).toBe('/me');
    expect(url.searchParams.get('action')).toBe('switch-tenant');
    expect(url.searchParams.get('popup')).toBe('1');
    expect(url.searchParams.get('tenant')).toBe(platformKey);
    expect(url.searchParams.get('redirect-to')).toBe(new URL(root).origin);
    expect(page.url()).toBe(at);
    await expect(page.getByLabel('What do you want to build?')).toBeVisible();
  });

  test('SWITCH-02 · a finished switch lands the tab that opened the chooser on the chosen platform’s Home, named in the top bar', async ({ page }) => {
    await home(page);
    const name = await nameOf(page, platformKey);
    const data = await signInFor(page, platformKey);
    await (await chooseOrganizations(page)).close();
    const paths = pathsOf(page);
    await signInReturn(page, data);
    await expect(page).toHaveURL((url) => url.pathname === `/platform/${platformKey}`);
    await expect(page.getByLabel('What do you want to build?')).toBeVisible({ timeout: 30_000 });
    // The trail names the platform from 640 px (spec 005 POLISH-04); narrower, the profile menu does.
    if ((page.viewportSize()?.width ?? 1280) >= 640) {
      await expect(page.getByRole('navigation', { name: 'Where you are' }).getByRole('link', { name })).toBeVisible();
    } else {
      await page.getByRole('banner').getByRole('button', { name: 'More options' }).click();
      await expect(page.getByRole('menuitem', { name })).toBeVisible();
      await page.keyboard.press('Escape');
    }
    // Straight there: no list of platforms in between.
    expect(paths.filter((p) => p !== '/sso-login-complete')).toEqual([`/platform/${platformKey}`]);
    // Only that platform's projects.
    for (const href of await page.locator('a[href*="/projects/"]').evaluateAll((links) => links.map((a) => a.getAttribute('href') ?? '')))
      expect(href.startsWith(`/platform/${platformKey}/`)).toBe(true);
  });

  test('SWITCH-03 · a switch started from a project page lands on the chosen platform’s Home, not on the project', async ({ page }) => {
    const id = await startProject(page, description('a page that says hello'));
    await expect(composer(page)).not.toHaveValue('', { timeout: 60_000 });
    const data = await signInFor(page, platformKey);
    await (await chooseOrganizations(page)).close();
    await signInReturn(page, data);
    await expect(page).toHaveURL((url) => url.pathname === `/platform/${platformKey}`);
    await expect(page.getByLabel('What do you want to build?')).toBeVisible({ timeout: 30_000 });
    expect(page.url()).not.toContain(`/projects/${id}`);
  });

  test('SWITCH-05 · picking ibl.ai’s shared platform lands on Base’s “doesn’t build on this platform” page, with its way back', async ({ page }) => {
    await home(page);
    const data = await signInFor(page, MAIN);
    await (await chooseOrganizations(page)).close();
    await signInReturn(page, data);
    await expect(page).toHaveURL((url) => url.pathname === `/platform/${MAIN}`);
    await expect(notHere(page)).toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole('link', { name: 'Choose a platform' })).toBeVisible();
  });

  test('SWITCH-06 · a chooser closed without picking leaves Base as it was, still signed in', async ({ page }) => {
    await home(page);
    const at = page.url();
    const paths = pathsOf(page);
    await (await chooseOrganizations(page)).close();
    await page.waitForTimeout(5_000);
    expect(page.url()).toBe(at);
    expect(paths).toEqual([]);
    expect(await signedIn(page)).toBe(true);
    await expect(page.getByLabel('What do you want to build?')).toBeVisible();
  });

  test('SWITCH-07 · a sign-in with no switch started still takes a typed description to a new project', async ({ page }) => {
    await home(page);
    const text = description('a page for a bakery’s weekly bread');
    // Typed on the landing page before signing in: Base keeps it in this tab (lib/base/draft.ts).
    await page.evaluate((text) => sessionStorage.setItem('base:draft', text), text);
    const data = await signInFor(page, platformKey);
    const paths = pathsOf(page);
    await signInReturn(page, data);
    await page.waitForURL(/\/platform\/[^/]+\/projects\/\d+/, { timeout: 180_000 });
    expect(paths).toContain('/start');
    expect(page.url()).toContain(`/platform/${platformKey}/projects/`);
    await expect(composer(page)).toHaveValue(text, { timeout: 60_000 });
  });
});

test.describe('switch journey: a member', () => {
  test.skip(!process.env.PLAYWRIGHT_MEMBER_USERNAME, 'no member account in e2e/.env.development: pnpm e2e:accounts creates one');
  test.use({
    storageState: async ({ browserName }, use) => {
      await use(`playwright/.auth/member-${browserName}.json`);
    },
  });

  test('SWITCH-04 · a member who picks their platform lands on it, where Base says building there needs an admin', async ({ page, context }) => {
    await stubChooser(context);
    await page.goto(`${appHost}/profile`);
    await expect(page.getByRole('banner').getByRole('button', { name: 'More options' })).toBeVisible({ timeout: 30_000 });
    const data = await signInFor(page, platformKey);
    await (await chooseOrganizations(page)).close();
    await signInReturn(page, data);
    await expect(page).toHaveURL((url) => url.pathname === `/platform/${platformKey}`);
    await expect(page.getByRole('heading', { name: 'Building here needs an admin' })).toBeVisible({ timeout: 30_000 });
  });
});

test.describe('switch journey: on a phone', () => {
  test.use({ hasTouch: true, viewport: { width: 412, height: 915 } });

  test('SWITCH-08 · on a 412 px phone Organizations is reachable by touch, and the switch lands as on a desktop', async ({ page, context }) => {
    await stubChooser(context);
    await home(page);
    const data = await signInFor(page, platformKey);
    const chooser = await chooseOrganizations(page, true);
    expect(new URL(chooser.url()).searchParams.get('popup')).toBe('1');
    await chooser.close();
    await signInReturn(page, data);
    await expect(page).toHaveURL((url) => url.pathname === `/platform/${platformKey}`);
    await expect(page.getByLabel('What do you want to build?')).toBeVisible({ timeout: 30_000 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  });
});

test.describe('switch journey: the other open tabs', () => {
  // Starting a project may set Base up on the platform first (BUILD-05).
  test.setTimeout(5 * 60_000);
  test.beforeEach(async ({ context }) => stubChooser(context));

  test('SWITCH-09 · another open tab follows a finished switch to the chosen platform within 5 seconds, still signed in', async ({ page, context }) => {
    // When the switch's new session reaches this tab (the padded token is not it).
    await page.addInitScript(() =>
      window.addEventListener('storage', (event) => {
        if (event.key === 'dm_token' && event.newValue && event.newValue === event.newValue.trim() && !sessionStorage.getItem('e2e:switched-at'))
          sessionStorage.setItem('e2e:switched-at', String(Date.now()));
      }),
    );
    await home(page);
    const other = await context.newPage();
    await home(other);
    await switchElsewhere(other, MAIN);
    await page.waitForURL((url) => url.pathname === `/platform/${MAIN}`, { timeout: 10_000 });
    const shownAt = await (
      await page.waitForFunction(
        () => [...document.querySelectorAll('h1, h2')].some((h) => h.textContent?.includes('Base doesn’t build on this platform')) && Date.now(),
        undefined,
        { timeout: 10_000 },
      )
    ).jsonValue();
    const switchedAt = Number(await page.evaluate(() => sessionStorage.getItem('e2e:switched-at')));
    expect(switchedAt).toBeGreaterThan(0);
    expect(Number(shownAt) - switchedAt).toBeLessThan(5_000);
    expect(new URL(page.url()).host).toBe(new URL(root).host);
    expect(await signedIn(page)).toBe(true);
  });

  test('SWITCH-10 · once both tabs settle, both stay on the chosen platform, and neither asks to sign in again', async ({ page, context }) => {
    await home(page);
    const other = await context.newPage();
    await home(other);
    const [here, there] = [pathsOf(page), pathsOf(other)];
    await switchElsewhere(other, MAIN);
    await page.waitForURL((url) => url.pathname === `/platform/${MAIN}`, { timeout: 10_000 });
    await page.waitForTimeout(10_000);
    for (const tab of [page, other]) {
      expect(new URL(tab.url()).host).toBe(new URL(root).host);
      expect(new URL(tab.url()).pathname).toBe(`/platform/${MAIN}`);
      await expect(notHere(tab)).toBeVisible();
      expect(await signedIn(tab)).toBe(true);
    }
    // Nothing went back to the old platform, or to a sign-in.
    expect(here).toEqual([`/platform/${MAIN}`]);
    expect(there.filter((p) => p !== '/sso-login-complete')).toEqual([`/platform/${MAIN}`]);
  });

  test('SWITCH-11 · a tab holding an unsent message stays, says where the switch went, with Go, and follows once nothing is unsent', async ({ page, context, browser }) => {
    const name = await nameOf(page, MAIN);
    const id = await startProject(page, description('a page that says hello'));
    // A new project's description waits in the composer: an unsent message.
    await expect(composer(page)).not.toHaveValue('', { timeout: 60_000 });
    const other = await context.newPage();
    await home(other);
    await switchElsewhere(other, MAIN);
    const line = page.getByText(`You switched to ${name} in another tab.`);
    await expect(line).toBeVisible({ timeout: 10_000 });
    await page.waitForTimeout(3_000);
    expect(new URL(page.url()).pathname).toBe(`/platform/${platformKey}/projects/${id}`);
    // Go: leaving asks first, as with any unsent message.
    page.once('dialog', (dialog) => void dialog.accept());
    await page.getByRole('button', { name: 'Go', exact: true }).click();
    await page.waitForURL((url) => url.pathname === `/platform/${MAIN}`, { timeout: 30_000 });
    await expect(notHere(page)).toBeVisible({ timeout: 30_000 });

    // Once nothing is unsent, a held tab follows by itself: a second session, as signed in.
    const fresh = await browser.newContext({ storageState: test.info().project.use.storageState as string });
    try {
      await stubChooser(fresh);
      const held = await fresh.newPage();
      await settleAuth(held);
      await startProject(held, description('a page that says hello'));
      await expect(composer(held)).not.toHaveValue('', { timeout: 60_000 });
      const switcher = await fresh.newPage();
      await home(switcher);
      await switchElsewhere(switcher, MAIN);
      await expect(held.getByText(`You switched to ${name} in another tab.`)).toBeVisible({ timeout: 10_000 });
      await composer(held).fill('');
      await held.waitForURL((url) => url.pathname === `/platform/${MAIN}`, { timeout: 10_000 });
      await expect(notHere(held)).toBeVisible({ timeout: 30_000 });
    } finally {
      await fresh.close();
    }
  });

  test('SWITCH-12 · a session refreshed on the same platform in another tab moves no tab', async ({ page, context }) => {
    await home(page);
    const other = await context.newPage();
    await home(other);
    const paths = pathsOf(page);
    // A new session for the same platform: the token changes, the platform doesn't.
    const data = await signInFor(other, platformKey);
    await other.evaluate(() => localStorage.setItem('dm_token', `${localStorage.getItem('dm_token')} `));
    await signInReturn(other, data);
    await page.waitForTimeout(5_000);
    expect(paths).toEqual([]);
    expect(new URL(page.url()).pathname).toBe(`/platform/${platformKey}`);
    await expect(page.getByLabel('What do you want to build?')).toBeVisible();
  });

  test('SWITCH-13 · in a held tab, a write the platform refuses is named in its own words, nothing shows as saved, and the switch line stays', async ({ page, context }) => {
    const name = await nameOf(page, MAIN);
    const id = await startProject(page, description('a page that says hello'));
    await seedVersions(page, id, [{ ...version(1, { status: 'ready' }), artifactId: 990013 }], 1);
    await archiveIs(page, 990013);
    // The platform refuses the old platform's writes on the new session.
    const deploys = await deploysRefused(page, 403, { detail: 'You do not have permission to perform this action.' });
    const saved: string[] = [];
    page.on('request', (request) => {
      if (request.method() === 'PATCH' && request.url().includes('/platform-metadata/')) saved.push(request.postData() ?? '');
    });
    await page.goto(projectUrl(id));
    await showsVersion(page, 1);
    await projectView(page, 'Chat');
    await composer(page).fill('Make the heading blue.');
    const other = await context.newPage();
    await home(other);
    await switchElsewhere(other, MAIN);
    const line = page.getByText(`You switched to ${name} in another tab.`);
    await expect(line).toBeVisible({ timeout: 10_000 });

    await projectView(page, 'Preview');
    await page.getByRole('region', { name: 'Preview' }).getByRole('button', { name: 'Publish', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: /^Publish / });
    await dialog.getByRole('button', { name: 'Publish', exact: true }).click();
    await expect(dialog.getByRole('alert')).toContainText('You don’t have permission to do that on this platform.', { timeout: 60_000 });
    expect(deploys).toHaveLength(1);
    await expect(dialog.getByText(/is live\./)).toHaveCount(0);
    expect(saved.filter((body) => body.includes('"published":{'))).toEqual([]);
    await dialog.getByRole('button', { name: 'Close' }).first().click();
    await projectView(page, 'Chat');
    await expect(line).toBeVisible();
    expect(new URL(page.url()).pathname).toBe(`/platform/${platformKey}/projects/${id}`);
  });

  test('SWITCH-14 · a tab still loading when a switch finishes follows it too, and never puts the session back', async ({ page, context }) => {
    await home(page);
    const other = await context.newPage();
    await home(other);
    // This tab loads again and waits on the list of its platforms: the loading screen, no page up.
    let asked = false;
    let answer = () => {};
    const waiting = new Promise<void>((resolve) => (answer = resolve));
    await page.route(/\/api\/core\/users\/platforms\//, async (route) => {
      const request = route.request();
      if (request.method() !== 'GET' || !new URL(request.url()).pathname.endsWith('/api/core/users/platforms/')) return route.fallback();
      asked = true;
      await waiting;
      // The tab may have left by now, and its read with it.
      await route.fallback().catch(() => {});
    });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect.poll(() => asked, { timeout: 60_000 }).toBe(true);
    await expect(page.getByRole('status', { name: 'Loading' })).toBeVisible();
    await expect(page.getByRole('banner')).toHaveCount(0);

    await switchElsewhere(other, MAIN);
    await page.waitForURL((url) => url.pathname === `/platform/${MAIN}`, { timeout: 10_000 });
    answer();
    await page.waitForTimeout(5_000);
    for (const tab of [page, other]) {
      expect(new URL(tab.url()).pathname).toBe(`/platform/${MAIN}`);
      await expect(notHere(tab)).toBeVisible();
      expect(await signedIn(tab)).toBe(true);
    }
    // Still the chosen platform's session: the tab that was loading never saved its own platform back.
    expect(await page.evaluate(() => localStorage.getItem('tenant'))).toBe(MAIN);
  });
});
