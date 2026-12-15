import type { Page } from '@playwright/test';
import { test, expect, appHost as root, platformKey, navItem } from './helpers';
import { expectSoundAt412 } from './a11y';

/**
 * Session journey — a session the platform no longer accepts signs in again (spec 008 US6:
 * SESSION-01 to SESSION-04). The platform answers one 403 "Invalid token." on most reads, the
 * status it gives a refusal (iblai-platform#3111), so Base asks a read that answers a dead session
 * 401 and only then goes to the sign-in service. Here the platform's reads answer as they do for a
 * dead session; the sign-in service is a stub nothing reaches. A live session whose list of
 * platforms doesn't load stays signed in (SESSION-04).
 */
// Every page lives under the platform, named here so the ledger sees the path.
const appHost = `${root}/platform/${platformKey}`;

const DEAD = { detail: 'Invalid token.' };
/** Base's own words for a refusal, which a dead session must never get. */
const FORBIDDEN = 'You don’t have permission to do that on this platform.';

/** The read that answers a dead session 401: Base's session check. */
const isCheck = (url: string) => url.includes('/recently-accessed-mentors/');
/** Base's own call for the project list, which Home and Projects both make. */
const isList = (url: string) => /\/projects\/\?shared=true/.test(url);

/** Home, once its own read of the project list has landed: from then on, only the next page reads it. */
async function openHome(page: Page) {
  const listed = page.waitForResponse((response) => isList(response.url()) && response.request().method() === 'GET', { timeout: 30_000 });
  await page.goto(appHost);
  await expect(page.getByLabel('What do you want to build?')).toBeVisible({ timeout: 30_000 });
  await listed;
}

/** The sign-in service's refresh, stubbed; returns each trip to it. */
async function signInService(page: Page) {
  const trips: { url: URL; at: number }[] = [];
  await page.route(/\/login\/complete\?/, (route) => {
    trips.push({ url: new URL(route.request().url()), at: Date.now() });
    return route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Sign-in stub</title>' });
  });
  return trips;
}

/** The paths where Base's refusal words showed, from now on, across navigations. */
async function watchForbidden(page: Page) {
  const seen: string[] = [];
  await page.exposeFunction('e2eForbidden', (path: string) => seen.push(path));
  const watch = (text: string) =>
    new MutationObserver(() => {
      if (document.body?.innerText.includes(text)) (window as unknown as { e2eForbidden: (p: string) => void }).e2eForbidden(location.pathname);
    }).observe(document, { childList: true, subtree: true, characterData: true });
  await page.addInitScript(watch, FORBIDDEN);
  await page.evaluate(watch, FORBIDDEN);
  return seen;
}

/** A trip back to `path` on this platform, through the sign-in service's refresh. */
function expectTripBackTo(trip: { url: URL } | undefined, path: string) {
  expect(trip, 'a trip to the sign-in service').toBeDefined();
  expect(trip!.url.pathname).toBe('/login/complete');
  expect(trip!.url.searchParams.get('redirect-to')).toBe(new URL(root).origin);
  expect(trip!.url.searchParams.get('redirect-path')).toBe(path);
  expect(trip!.url.searchParams.get('tenant')).toBe(platformKey);
}

/** The platform's list of the builder's platforms, which the SDK's provider reads before it opens one. */
const isPlatforms = (url: URL) => url.pathname.endsWith('/api/core/users/platforms/');
/** The SDK's join of the platform in the address, asked for when that list doesn't hold it. */
const isJoin = (url: URL) => url.pathname.endsWith('/api/core/users/platforms/self-link/');

/** Every page load that leaves Base, stubbed and noted: a sign-out must never reach the sign-in service, which would end the shared session. */
async function watchLeaving(page: Page) {
  const left: string[] = [];
  await page.route(
    (url) => url.origin !== new URL(root).origin,
    (route) => {
      const request = route.request();
      if (!request.isNavigationRequest() || request.frame() !== page.mainFrame()) return route.fallback();
      left.push(new URL(request.url()).pathname);
      return route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Sign-in stub</title>' });
    },
  );
  return left;
}

/** Projects, from the sidebar: inside the drawer on a phone. */
async function openProjects(page: Page) {
  if (page.viewportSize()!.width < 768) await page.getByRole('button', { name: /toggle sidebar/i }).click();
  await navItem(page, 'Projects').click();
}

test.describe('session journey', () => {
  test('SESSION-01 · a session the platform no longer accepts signs in again on opening a page, back to that page, with no refusal shown', async ({ page }) => {
    const trips = await signInService(page);
    const forbidden = await watchForbidden(page);
    let refusedAt = 0;
    // Every read answers as the platform answers a dead session; only the check tells it apart.
    await page.route(/\/dm\/api\//, (route) => {
      const request = route.request();
      if (request.method() === 'OPTIONS') return route.fallback();
      if (isCheck(request.url())) return route.fulfill({ status: 401, json: DEAD });
      refusedAt ||= Date.now();
      return route.fulfill({ status: 403, json: DEAD });
    });
    await page.goto(`${appHost}/projects`);
    await expect.poll(() => trips.length, { timeout: 30_000 }).toBeGreaterThan(0);
    expectTripBackTo(trips[0], `/platform/${platformKey}/projects`);
    expect(trips[0].at - refusedAt, 'from the first refusal to the sign-in service (SC-007)').toBeLessThanOrEqual(5_000);
    expect(forbidden).toEqual([]);
  });

  test('SESSION-02 · a session that ends mid-use signs in again on Base’s next refused call, back to the page it was for', async ({ page }) => {
    await openHome(page);
    const trips = await signInService(page);
    const forbidden = await watchForbidden(page);
    let refusedAt = 0;
    // From now on the session is dead: the list Projects reads is refused, the check answers 401.
    await page.route(/\/dm\/api\//, (route) => {
      const request = route.request();
      if (request.method() === 'OPTIONS') return route.fallback();
      if (isCheck(request.url())) return route.fulfill({ status: 401, json: DEAD });
      if (!isList(request.url())) return route.fallback();
      refusedAt ||= Date.now();
      return route.fulfill({ status: 403, json: DEAD });
    });
    await openProjects(page);
    await expect.poll(() => trips.length, { timeout: 30_000 }).toBeGreaterThan(0);
    expect(refusedAt, 'Base’s own call was refused').toBeGreaterThan(0);
    expectTripBackTo(trips[0], `/platform/${platformKey}/projects`);
    expect(trips[0].at - refusedAt, 'from the refusal to the sign-in service (SC-007)').toBeLessThanOrEqual(5_000);
    expect(forbidden).toEqual([]);
  });

  test('SESSION-03 · a live session’s refusal is named in Base’s words and sends nobody to sign in', async ({ page }) => {
    await openHome(page);
    const trips = await signInService(page);
    const checks: number[] = [];
    page.on('response', (response) => {
      if (isCheck(response.url()) && response.request().method() === 'GET') checks.push(response.status());
    });
    // A refusal the platform means: the list is refused, the session check asks the platform itself.
    await page.route((url) => isList(url.href), (route) =>
      route.request().method() === 'GET'
        ? route.fulfill({ status: 403, json: { detail: 'You do not have permission to perform this action.' } })
        : route.fallback(),
    );
    await openProjects(page);
    await expect(page.getByText(FORBIDDEN).first()).toBeVisible({ timeout: 30_000 });
    await expect.poll(() => checks, { timeout: 15_000 }).toContain(200);
    await page.waitForTimeout(4_000);
    expect(trips).toEqual([]);
    expect(new URL(page.url()).pathname).toBe(`/platform/${platformKey}/projects`);
  });

  test('SESSION-04 · a list of the builder’s platforms that doesn’t load is named with a retry, and nobody is signed out', async ({ page }) => {
    // The data layer asks six times over about half a minute before it gives up.
    test.setTimeout(4 * 60_000);
    const left = await watchLeaving(page);
    const joins: string[] = [];
    let fail = true;
    await page.route(/\/api\/core\/users\/platforms\//, (route) => {
      const url = new URL(route.request().url());
      // Never asked of the real platform: a join would change the builder's membership.
      if (isJoin(url)) {
        joins.push(route.request().method());
        return route.fulfill({ status: 500, json: { detail: 'e2e' } });
      }
      return fail && isPlatforms(url) && route.request().method() === 'GET'
        ? route.fulfill({ status: 500, json: { detail: 'e2e' } })
        : route.fallback();
    });
    await page.goto(appHost);
    const alert = page.getByRole('alert').filter({ hasText: 'Your platforms didn’t load.' });
    // Named, or signed out: whichever comes first.
    await expect.poll(async () => left.length > 0 || (await alert.isVisible()), { timeout: 120_000 }).toBe(true);
    expect(left, 'nobody is sent to sign in or out').toEqual([]);
    await expect(alert).toContainText('Your platforms didn’t load. The platform didn’t answer. Try again.');
    expect(joins, 'no join is asked of a platform the builder is on').toEqual([]);
    await expectSoundAt412(page, '#main-content');
    // Once the platform answers, Try again opens the page.
    fail = false;
    await alert.getByRole('button', { name: 'Try again' }).click();
    await expect(page.getByLabel('What do you want to build?')).toBeVisible({ timeout: 60_000 });
    // The page's own title again, not the failure's.
    await expect(page).toHaveTitle('Home · Base');
    expect(left).toEqual([]);
  });
});
