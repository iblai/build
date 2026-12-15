import { test, expect, appHost as root, platformKey, navItem } from './helpers';
import type { Page } from '@playwright/test';
import { asUser, usernameOf } from './build-helpers';
import { expectAxeClean, expectSoundAt412 } from './a11y';

/**
 * Navigate journey — the sidebar, Search and Projects' Mine and Shared with me (spec 002: NAV-01
 * to NAV-07, FIND-01 to FIND-06). The test platform holds projects of both test admins.
 */
// Every page lives under the platform, named here so the ledger sees the path.
const appHost = `${root}/platform/${platformKey}`;
const projectsPage = `${appHost}/projects`;

const sidebar = (page: Page) => page.locator('[data-sidebar="sidebar"]').first();
const ROWS = ['Home', 'Search', 'Projects', 'Templates', 'Connectors', 'Automations', 'Settings'];

/** A project of the platform's, as the platform lists it. */
async function someProject(page: Page) {
  const { body } = await asUser(page, 'GET', `/api/ai-mentor/orgs/${platformKey}/projects/?shared=true&ordering=-updated_at&limit=1`);
  return body.results[0] as { id: number; name: string; description: string };
}

const openSearch = async (page: Page) => {
  await navItem(page, 'Search').click();
  return page.getByRole('dialog', { name: 'Search projects' });
};

test.describe('navigate journey', () => {
  // The project list reads every owner's records first: under a full run's load it has taken over 30 s.
  test.setTimeout(90_000);

  test('NAV-01 · the sidebar holds New project and Base’s rows, the current page marked', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(projectsPage);
    for (const name of ROWS) await expect(navItem(page, name)).toBeVisible({ timeout: 30_000 });
    // The SDK marks the current row by its colour alone, with no aria-current.
    const fill = (name: string) => navItem(page, name).evaluate((el) => getComputedStyle(el).backgroundColor);
    await expect.poll(() => fill('Projects')).not.toBe(await fill('Templates'));
    await expect(sidebar(page).getByRole('button', { name: 'New project' })).toBeVisible();
  });

  test('NAV-02 · an admin sees the platform’s credit balance, which leads to its billing', async ({ page }) => {
    await page.goto(appHost);
    const balance = page.locator('header').getByRole('button', { name: /credit/i });
    // The SDK shows the balance only where the platform has a credit account (NAV-03).
    test.skip(!(await balance.isVisible({ timeout: 15_000 }).catch(() => false)), 'this test platform has no credit account');
    await balance.click();
    await expect(page.getByText(/billing|credits|plan/i).first()).toBeVisible({ timeout: 30_000 });
  });

  test('NAV-03 · a platform with no credit account shows no balance, never a zero', async ({ page }) => {
    await page.route(/\/api\/billing\/account\//, (route) => route.fulfill({ status: 404, json: { detail: 'Not found.' } }));
    await page.goto(appHost);
    await expect(page.getByLabel('What do you want to build?')).toBeVisible({ timeout: 30_000 });
    await expect(page.locator('header').getByText(/^0(\.0+)? credits?$/i)).toHaveCount(0);
  });

  test('NAV-04 · New project opens Home with the box focused', async ({ page }) => {
    await page.goto(projectsPage);
    await sidebar(page).getByRole('button', { name: 'New project' }).click();
    await expect(page).toHaveURL((url) => url.pathname === `/platform/${platformKey}`);
    await expect(page.getByLabel('What do you want to build?')).toBeFocused({ timeout: 30_000 });
  });

  test('NAV-05 · on a 412 px phone every sidebar row is in the menu and reachable by touch', async ({ page }) => {
    await page.setViewportSize({ width: 412, height: 900 });
    await page.goto(projectsPage);
    await page.getByRole('button', { name: /toggle sidebar/i }).click();
    for (const name of ROWS) await expect(navItem(page, name)).toBeVisible({ timeout: 30_000 });
    await navItem(page, 'Templates').click();
    await expect(page).toHaveURL(/\/templates$/);
  });

  test('FIND-01 · Search finds a project by a word of its name or description and opens it', async ({ page }) => {
    await page.goto(appHost);
    const project = await someProject(page);
    const dialog = await openSearch(page);
    const word = project.name.split(/\s+/).find((w) => w.length > 3) ?? project.name;
    await dialog.getByRole('searchbox', { name: 'Search projects' }).fill(word);
    const hit = dialog.getByRole('link', { name: new RegExp(project.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) }).first();
    await expect(hit).toBeVisible({ timeout: 30_000 });
    await expectAxeClean(page, '[role=dialog]');
    await dialog.getByRole('searchbox').fill('zzz-e2e-no-such-project');
    await expect(dialog.getByText('No project matches “zzz-e2e-no-such-project”.')).toBeVisible({ timeout: 30_000 });
    await dialog.getByRole('searchbox').fill(word);
    await hit.click();
    await expect(page).toHaveURL(/\/projects\/\d+/);
  });

  test('FIND-02 · Mine shows the builder’s projects and Shared with me others’, each with who started it', async ({ page }) => {
    await page.goto(projectsPage);
    const list = page.getByRole('region', { name: 'On this platform' });
    await expect(list.getByRole('link').first()).toBeVisible({ timeout: 60_000 });
    await expect(page.getByRole('button', { name: 'Mine' })).toHaveAttribute('aria-pressed', 'true');
    await expect(list.getByText(/^by \S+$/)).toHaveCount(0);
    await page.getByRole('button', { name: 'Shared with me' }).click();
    // The tab reads the platform's list to find other builders' projects: its rows, or that there are none.
    const rows = list.getByRole('link');
    const none = list.getByText('No one else has started a project');
    await expect(rows.first().or(none)).toBeVisible({ timeout: 60_000 });
    if (await rows.count()) await expect(rows.first().getByText(/^by \S+$/)).toBeVisible();
    else await expect(none).toBeVisible();
    await expectSoundAt412(page, '#main-content');
  });

  test('FIND-03 · none of one’s own but some shared points to Shared with me', async ({ page }) => {
    // The platform answers with one project, someone else’s.
    await page.route(/\/api\/ai-mentor\/orgs\/[^/]+\/projects\/\?/, async (route) => {
      const real = await (await route.fetch()).json();
      const other = real.results.find((r: { owner_username: string }) => r.owner_username !== real.results[0]?.owner_username) ?? {
        ...real.results[0],
        owner_username: 'someone-else',
      };
      route.fulfill({ json: { count: 1, next: null, previous: null, results: [{ ...other, owner_username: 'someone-else' }] } });
    });
    await page.goto(projectsPage);
    const list = page.getByRole('region', { name: 'On this platform' });
    await expect(list.getByText('You haven’t started a project')).toBeVisible({ timeout: 60_000 });
    await list.getByRole('button', { name: 'Shared with me' }).click();
    await expect(page.getByRole('button', { name: 'Shared with me' }).first()).toHaveAttribute('aria-pressed', 'true');
  });

  test('FIND-04 · a search that fails is named with a retry, never no match', async ({ page }) => {
    let fail = true;
    await page.route(/\/projects\/\?.*search=/, (route) => (fail ? route.fulfill({ status: 503, body: '' }) : route.continue()));
    await page.goto(appHost);
    const dialog = await openSearch(page);
    await dialog.getByRole('searchbox', { name: 'Search projects' }).fill('hello');
    const alert = dialog.getByRole('alert');
    await expect(alert).toContainText('The search didn’t work.', { timeout: 30_000 });
    await expect(dialog.getByText(/No project matches/)).toHaveCount(0);
    fail = false;
    await alert.getByRole('button', { name: 'Try again' }).click();
    await expect(alert).toHaveCount(0, { timeout: 30_000 });
  });

  test('FIND-05 · a tab reads on past pages of someone else’s projects, and is empty only when the platform holds none', async ({ page }) => {
    // The platform's list, whoever started each project: a page of the builder's own, then one project of someone else's.
    const me = await usernameOf(page);
    const reads: number[] = [];
    let base: Record<string, unknown> | undefined;
    let endless = false;
    await page.route(/\/api\/ai-mentor\/orgs\/[^/]+\/projects\/\?/, async (route) => {
      const url = new URL(route.request().url());
      if (url.searchParams.has('username') || url.searchParams.has('search')) return route.fallback();
      const offset = Number(url.searchParams.get('offset'));
      reads.push(offset);
      // A platform whose every page holds the builder's own and says there is more.
      if (endless) return route.fulfill({ json: { count: 99_999, next: 'more', previous: null, results: [{ ...base, owner_username: me }] } });
      const real = await (await route.fetch()).json();
      const rows = real.results as { name: string; mentors?: unknown[] }[];
      base ??= rows.find((row) => row.name.startsWith('E2E ') && row.mentors?.length);
      if (offset === 0) return route.fulfill({ json: { ...real, next: 'more', results: rows.map((row) => ({ ...row, owner_username: me })) } });
      const theirs = { ...base, id: 999_999_998, name: 'E2E a project past the first page', owner_username: 'e2e-someone-else' };
      return route.fulfill({ json: { ...real, next: null, results: offset === 100 ? [theirs] : [] } });
    });
    await page.route(/\/platform-metadata\/\?.*username=e2e-someone-else/, (route) => route.fulfill({ json: { metadata: {} } }));
    await page.goto(projectsPage);
    const list = page.getByRole('region', { name: 'On this platform' });
    await expect(list.getByRole('link').first()).toBeVisible({ timeout: 60_000 });
    await page.getByRole('button', { name: 'Shared with me' }).click();
    const theirs = list.getByRole('link').filter({ hasText: 'E2E a project past the first page' });
    await expect(theirs).toHaveCount(1, { timeout: 60_000 });
    await expect(theirs.getByText('by e2e-someone-else')).toBeVisible();
    await expect(list.getByText('No one else has started a project')).toHaveCount(0);
    // Read to its end, the list offers no more.
    expect(reads.slice(0, 2)).toEqual([0, 100]);
    await expect(list.getByRole('button', { name: 'Show more' })).toHaveCount(0);

    // A list too long to read at once: never "none" while the platform has more, and Show more looks further.
    endless = true;
    reads.length = 0;
    await page.reload();
    await expect(list.getByRole('link').first()).toBeVisible({ timeout: 60_000 });
    await page.getByRole('button', { name: 'Shared with me' }).click();
    await expect(list.getByText('None among this platform’s newest projects. Show more looks further.')).toBeVisible({ timeout: 60_000 });
    await expect(list.getByText('No one else has started a project')).toHaveCount(0);
    const looked = reads.length;
    await list.getByRole('button', { name: 'Show more' }).click();
    await expect.poll(() => reads.length, { timeout: 60_000 }).toBeGreaterThan(looked);
  });

  test('FIND-06 · a search with more matches than it shows says so', async ({ page }) => {
    await page.route(/\/projects\/\?.*search=/, async (route) => {
      const real = await (await route.fetch()).json();
      const rows = real.results as { id: number; name: string }[];
      if (!new URL(route.request().url()).searchParams.get('search')!.startsWith('E2E')) return route.fulfill({ json: real });
      // Twenty-five matches, as the platform shapes them.
      route.fulfill({ json: { ...real, next: null, results: Array.from({ length: 25 }, (_, i) => ({ ...rows[i % rows.length], id: 990_000_000 + i, name: `E2E match ${i + 1}` })) } });
    });
    await page.goto(appHost);
    const dialog = await openSearch(page);
    await dialog.getByRole('searchbox', { name: 'Search projects' }).fill('E2E');
    await expect(dialog.getByRole('link')).toHaveCount(20, { timeout: 30_000 });
    await expect(dialog.getByText('These are the first 20. Add a word to narrow the search.')).toBeVisible();
    await dialog.getByRole('searchbox').fill('zzz-e2e-no-such-project');
    await expect(dialog.getByText(/No project matches/)).toBeVisible({ timeout: 30_000 });
    await expect(dialog.getByText(/These are the first/)).toHaveCount(0);
  });

  test('NAV-07 · a failed read of the platform’s settings is named with a retry, on Projects, Connectors and Search', async ({ page }) => {
    // The SDK tries the read again several times before it gives up: half a minute a page.
    test.setTimeout(5 * 60_000);
    let fail = true;
    await page.route(/\/api\/core\/orgs\/[^/]+\/metadata\//, (route) =>
      fail && route.request().method() === 'GET' ? route.fulfill({ status: 500, json: { detail: 'e2e' } }) : route.fallback(),
    );
    const main = page.locator('#main-content');
    await page.goto(`${appHost}/connectors`);
    await expect(main.getByRole('alert')).toContainText('This platform’s settings didn’t load. The platform didn’t answer. Try again.', { timeout: 90_000 });
    await page.goto(projectsPage);
    const alert = main.getByRole('alert');
    await expect(alert).toContainText('The projects didn’t load. The platform didn’t answer. Try again.', { timeout: 90_000 });
    await expect(main.getByText('No projects yet')).toHaveCount(0);
    // Search, with the read still failing, is a failed search, never "no match".
    const dialog = await openSearch(page);
    await dialog.getByRole('searchbox', { name: 'Search projects' }).fill('hello');
    await expect(dialog.getByRole('alert')).toContainText('The search didn’t work.', { timeout: 30_000 });
    await expect(dialog.getByText(/No project matches/)).toHaveCount(0);
    await page.keyboard.press('Escape');
    // Once the platform answers, Try again loads the list, with no false "none yet" on the way.
    fail = false;
    const none = main.getByText('No projects yet');
    let sawNone = false;
    const watch = setInterval(() => void none.count().then((n) => (sawNone ||= n > 0), () => undefined), 100);
    await alert.getByRole('button', { name: 'Try again' }).click();
    await expect(page.getByRole('region', { name: 'On this platform' }).getByRole('link').first()).toBeVisible({ timeout: 60_000 });
    clearInterval(watch);
    expect(sawNone).toBe(false);
  });
});

test.describe('navigate journey: a member', () => {
  test.skip(!process.env.PLAYWRIGHT_MEMBER_USERNAME, 'no member account in e2e/.env.development: pnpm e2e:accounts creates one');
  test.use({
    storageState: async ({ browserName }, use) => {
      await use(`playwright/.auth/member-${browserName}.json`);
    },
  });

  test('NAV-06 · a member is offered Home and Profile, and no way to start a project', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(projectsPage);
    await expect(page.getByRole('heading', { name: 'Building here needs an admin' })).toBeVisible({ timeout: 30_000 });
    for (const name of ['Home', 'Profile']) await expect(navItem(page, name)).toBeVisible();
    for (const name of ROWS.slice(1)) await expect(navItem(page, name)).toHaveCount(0);
    await expect(sidebar(page).getByRole('button', { name: 'New project' })).toHaveCount(0);
    await expect(page.locator('#main-content').getByRole('link', { name: 'New project' })).toHaveCount(0);
  });
});
