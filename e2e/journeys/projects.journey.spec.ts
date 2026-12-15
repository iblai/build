import { test, expect, appHost as root, platformKey, settleAuth } from './helpers';
import type { Page } from '@playwright/test';
import { answerRequests, asUser, composer, description, projectUrl, readyToSend, startProject, turnStarts } from './build-helpers';

/** The request the platform holds for project `id`, as its owner keeps it. */
async function heldRequest(page: Page, id: number) {
  const { status, body } = await asUser(page, 'GET', `/api/core/users/platform-metadata/?platform_key=${platformKey}`);
  return status === 200 ? (body.metadata[`base:project:${id}`]?.request ?? null) : null;
}

/** Answers the project's requests here, at once and with nothing built. */
const answerNothing = (page: Page) =>
  answerRequests(page, (ws) => {
    turnStarts(ws);
    ws.send(JSON.stringify({ data: 'Nothing to change.' }));
    ws.send(JSON.stringify({ data: '', eos: true }));
  });

/**
 * From the first write of `key` once `armed`, the owner's reads of their records say `key` is gone, as a write
 * the platform merged at the same moment would leave it; with `once`, only until Base writes it again.
 * A rewrite is a write of the value written just before: the page never writes one value twice in a row.
 */
async function undoWrites(page: Page, key: string, once: boolean) {
  const state = { armed: false, wrote: false, last: '', undone: 0, rewrites: 0 };
  await page.route(/\/api\/core\/users\/platform-metadata\/\?platform_key=[^&]+$/, async (route) => {
    const request = route.request();
    if (request.method() === 'PATCH') {
      const value = request.postDataJSON()?.metadata?.[key];
      if (state.armed && value !== undefined) {
        const text = JSON.stringify(value);
        if (state.undone && text === state.last) state.rewrites++;
        state.last = text;
        state.wrote = true;
      }
      return route.continue();
    }
    if (request.method() !== 'GET' || !state.wrote || (once && state.rewrites)) return route.continue();
    const response = await route.fetch();
    const body = await response.json();
    delete body.metadata?.[key];
    state.undone++;
    return route.fulfill({ response, json: body });
  });
  return state;
}

/**
 * Projects journey — Base opens on every project of the platform, each opens where it was left,
 * and only an admin sees them (spec 001: PROJ-01 to PROJ-09). Live on the test platform, which
 * the build and publish journeys fill with projects in every state. It cannot be emptied or made
 * to fail on demand, so PROJ-03 and PROJ-07 answer the list as the platform would.
 */
// Every page lives under the platform, named here so the ledger sees the path.
const appHost = `${root}/platform/${platformKey}`;
// Spec 002 moves the list to Projects, split into Mine and Shared with me, and the box to Home.
const projectsPage = `${appHost}/projects`;

const list = (page: Page) => page.getByRole('region', { name: 'On this platform' });
const rows = (page: Page) => list(page).getByRole('link');
/** Rows whose state pill says one of `states`. */
const inState = (page: Page, states: RegExp) => rows(page).filter({ has: page.locator('[data-tone]').filter({ hasText: states }) });
const READY = /^(Ready|Published|Changes not published)$/;

/** Sends a project's first request and waits until the agent works on it. */
async function startRequest(page: Page, what: string) {
  const id = await startProject(page, description(what));
  await readyToSend(page);
  await composer(page).press('Enter');
  await expect(page.getByText(/^Working · \d+:\d\d$/)).toBeVisible({ timeout: 60_000 });
  return id;
}

/** Stops the agent on a page that sent a request, and waits for the request to end. */
async function stopRequest(page: Page) {
  const stop = page.getByRole('button', { name: 'Stop', exact: true });
  await expect(stop).toBeEnabled({ timeout: 120_000 });
  await stop.click();
  await expect(page.getByText('Stopped. The request ended without a new version.')).toBeVisible({ timeout: 5 * 60_000 });
}

test.describe('projects journey', () => {
  test.setTimeout(10 * 60_000);

  test('PROJ-01 · Base lists every project, most recently worked on first, with its latest version, when, and state', async ({ page }) => {
    const id = await startProject(page, description('a page that says hello'));
    await page.goto(projectsPage);
    await expect(rows(page).first()).toBeVisible({ timeout: 60_000 });
    // The newest project leads, with no version yet.
    await expect(rows(page).first()).toHaveAttribute('href', `/platform/${platformKey}/projects/${id}`);
    await expect(rows(page).first().locator('[data-tone]')).toHaveText('No version yet');
    await expect(rows(page).first()).toContainText(/(ago|now|in \d+ \w+)$/);
    // A built project names its latest version and its state (spec 006 DENSE-01: "v2", a pill).
    const built = rows(page).filter({ has: page.getByText(/^v\d+$/) }).first();
    await expect(built).toBeVisible();
    await expect(built.locator('[data-tone]')).toHaveText(/^(Ready|Published|Changes not published|Last version failed|Preparing a version|Building)$/);
    // The rest of the platform's projects are a tab away.
    await expect(page.getByRole('button', { name: 'Shared with me' })).toBeVisible();
  });

  test('PROJ-02 · a project opens from the list with its chat and its latest ready version in the preview', async ({ page }) => {
    await page.goto(projectsPage);
    const built = inState(page, READY).first();
    await expect(built).toBeVisible({ timeout: 60_000 });
    const name = (await built.locator('span[title]').getAttribute('title'))!;
    await built.click();
    await page.waitForURL(/\/projects\/\d+/);
    await expect(page.getByRole('heading', { level: 1, name })).toBeVisible({ timeout: 60_000 });
    await expect(page.getByRole('region', { name: 'Chat' })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Preview' }).getByText(/^Version \d+$/)).toBeVisible({ timeout: 60_000 });
    await expect(page.getByRole('region', { name: 'Preview' }).getByTitle(`Preview of ${name}`)).toHaveAttribute('src', /^https:\/\//);
  });

  test('PROJ-03 · a platform with no projects says there are none yet, and offers the description box', async ({ page }) => {
    await page.route(/\/api\/ai-mentor\/orgs\/[^/]+\/projects\/\?/, (route) => route.fulfill({ json: { count: 0, next: null, previous: null, results: [] } }));
    await page.goto(projectsPage);
    await expect(list(page).getByText('No projects yet')).toBeVisible({ timeout: 60_000 });
    await expect(list(page).getByText('Describe an app on Home and Base builds it here.')).toBeVisible();
    // New project opens Home with the box focused (FIND-03, NAV-04).
    await list(page).getByRole('link', { name: 'New project' }).click();
    await expect(page.getByLabel('What do you want to build?')).toBeFocused({ timeout: 30_000 });
  });

  test('PROJ-04 · past one page, the list offers the next', async ({ page }) => {
    await page.goto(projectsPage);
    await expect(rows(page).first()).toBeVisible({ timeout: 60_000 });
    const more = list(page).getByRole('button', { name: 'Show more' });
    await expect(more).toBeVisible();
    const before = await rows(page).count();
    await more.click();
    await expect.poll(() => rows(page).count(), { timeout: 60_000 }).toBeGreaterThan(before);
    // No project shows twice across the pages.
    const hrefs = await rows(page).evaluateAll((links) => links.map((a) => a.getAttribute('href')));
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });

  test('PROJ-05 · switching platform changes the address, and the list shows only that platform’s projects', async ({ page }) => {
    const other = process.env.PLAYWRIGHT_SECOND_PLATFORM;
    test.skip(!other, 'the admin test account is an admin of one platform: set PLAYWRIGHT_SECOND_PLATFORM to a second one it administers');
    const asked: string[] = [];
    page.on('request', (request) => {
      if (/\/projects\/\?shared=true/.test(request.url())) asked.push(request.url());
    });
    await page.goto(`${root}/platform/${other}/projects`);
    await expect(page).toHaveURL(new RegExp(`/platform/${other}/projects$`));
    await expect(list(page)).toBeVisible({ timeout: 60_000 });
    expect(asked.length).toBeGreaterThan(0);
    for (const url of asked) expect(url).toContain(`/orgs/${other}/projects/`);
    for (const href of await rows(page).evaluateAll((links) => links.map((a) => a.getAttribute('href')))) expect(href).toContain(`/platform/${other}/`);
  });

  test('PROJ-07 · a list that fails to load is named with a retry, never shown empty', async ({ page }) => {
    let fail = true;
    await page.route(/\/api\/ai-mentor\/orgs\/[^/]+\/projects\/\?/, (route) => (fail ? route.fulfill({ status: 503, body: '' }) : route.continue()));
    await page.goto(projectsPage);
    const alert = list(page).getByRole('alert');
    await expect(alert).toContainText('The projects didn’t load. The platform didn’t answer. Try again.', { timeout: 60_000 });
    await expect(list(page).getByText('No projects yet')).toHaveCount(0);
    fail = false;
    await alert.getByRole('button', { name: 'Try again' }).click();
    await expect(rows(page).first()).toBeVisible({ timeout: 60_000 });
    await expect(alert).toHaveCount(0);
  });

  test('PROJ-08 · after a reload the project, its versions, chat, publish state and request in progress are as the platform holds them', async ({ page }) => {
    // A project with versions and a publish state, as the build and publish journeys leave one.
    await page.goto(projectsPage);
    const built = inState(page, READY).first();
    await expect(built).toBeVisible({ timeout: 60_000 });
    await built.click();
    await page.waitForURL(/\/projects\/\d+/);
    const pane = page.getByRole('region', { name: 'Preview' });
    await expect(pane.getByText(/^Version \d+$/)).toBeVisible({ timeout: 60_000 });
    const seen = async () => ({
      version: await pane.getByText(/^Version \d+$/).textContent(),
      versions: await pane.getByRole('button', { name: /^Versions \(\d+\)$/ }).textContent(),
      live: await pane.getByText('Live', { exact: true }).count(),
      messages: await page.getByRole('region', { name: 'Chat' }).getByText(/\S/).count(),
    });
    const before = await seen();
    await page.reload();
    await expect(pane.getByText(/^Version \d+$/)).toBeVisible({ timeout: 60_000 });
    await expect.poll(seen, { timeout: 30_000 }).toMatchObject({ version: before.version, versions: before.versions, live: before.live });

    // A request in progress: after a reload the page says the agent is at work on it.
    const id = await startRequest(page, 'a page that says hello');
    await expect.poll(async () => (await heldRequest(page, id))?.startedAt ?? null, { timeout: 60_000 }).not.toBeNull();
    await page.reload();
    await expect(page.getByText('The agent is working on this project in another tab.')).toBeVisible({ timeout: 60_000 });
    await page.goto(projectsPage);
    await expect(rows(page).and(page.locator(`[href$="/projects/${id}"]`))).toContainText('Building', { timeout: 60_000 });
  });

  test('PROJ-09 · two projects at work both show as building, and each request goes on without the other', async ({ browser }, info) => {
    const open = async () => {
      const page = await browser.newPage({ storageState: info.project.use.storageState as string });
      await settleAuth(page);
      return page;
    };
    const [one, two, viewer] = await Promise.all([open(), open(), open()]);
    try {
      const [first, second] = await Promise.all([startRequest(one, 'a page that says hello'), startRequest(two, 'a page that says goodbye')]);
      await viewer.goto(projectsPage);
      for (const id of [first, second]) {
        await expect(rows(viewer).and(viewer.locator(`[href$="/projects/${id}"]`))).toContainText('Building', { timeout: 60_000 });
      }
      // Both still at work: neither waited for the other.
      await expect(one.getByText(/^Working · \d+:\d\d$/)).toBeVisible();
      await expect(two.getByText(/^Working · \d+:\d\d$/)).toBeVisible();
      await Promise.all([stopRequest(one), stopRequest(two)]);
    } finally {
      await Promise.all([one.close(), two.close(), viewer.close()]);
    }
  });

  test('PROJ-10 · a platform the builder is not on is named so, theirs is offered, and they stay signed in', async ({ page }) => {
    await page.goto(`${root}/platform/e2e-not-yours-${Date.now()}`);
    await expect(page.getByRole('heading', { name: 'This platform isn’t one of yours' })).toBeVisible({ timeout: 30_000 });
    // Still here and still signed in a while later: nothing switched platforms behind the page.
    await page.waitForTimeout(5_000);
    expect(new URL(page.url()).host).toBe(new URL(root).host);
    expect(await page.evaluate(() => !!(localStorage.getItem('axd_token') || localStorage.getItem('dm_token')))).toBe(true);
    await page.getByRole('link', { name: 'Choose a platform' }).click();
    await expect(page).toHaveURL((url) => url.pathname === `/platform/${platformKey}`, { timeout: 30_000 });
    await expect(page.getByLabel('What do you want to build?')).toBeVisible({ timeout: 30_000 });
  });

  test('PROJ-11 · main’s address says Base does not build there and offers a platform, within seconds', async ({ page }) => {
    await page.goto(`${root}/platform/main`);
    await expect(page.getByRole('heading', { name: 'Base doesn’t build on this platform' })).toBeVisible({ timeout: 15_000 });
    await page.getByRole('link', { name: 'Choose a platform' }).click();
    await expect(page).toHaveURL((url) => url.pathname === `/platform/${platformKey}`, { timeout: 30_000 });
  });

  test('PROJ-12 · every signed-in page is titled after itself and keeps that title', async ({ page }) => {
    const titled: [string, string][] = [
      ['', 'Home · Base'],
      ['/projects', 'Projects · Base'],
      ['/templates', 'Templates · Base'],
      ['/connectors', 'Connectors · Base'],
      ['/automations', 'Automations · Base'],
      ['/settings', 'Platform · Settings · Base'],
      ['/settings/audit', 'Audit log · Settings · Base'],
      ['/profile', 'Profile · Base'],
      ['/account', 'Account · Base'],
      ['/notifications', 'Notifications · Base'],
      ['/admin/users', 'Users · Base'],
      ['/admin/analytics', 'Analytics · Base'],
    ];
    for (const [path, title] of titled) {
      await page.goto(`${appHost}${path}`);
      await expect(page).toHaveTitle(title, { timeout: 30_000 });
      await page.waitForTimeout(3_000);
      await expect(page, `${path || '/'} kept its title`).toHaveTitle(title);
    }
    await startProject(page, description('a page that says hello'));
    const name = (await page.locator('#main-content h1').first().textContent())!.trim();
    await expect(page).toHaveTitle(`${name} · Base`, { timeout: 30_000 });
    await page.waitForTimeout(5_000);
    await expect(page).toHaveTitle(`${name} · Base`);
    // One title in the page: a second one would show for a moment on every later page.
    await expect(page.locator('head title')).toHaveCount(1);
  });

  test('PROJ-13 · an address Base does not have, or a project not on the platform, is named on Base’s own page with a way back', async ({ page }) => {
    for (const address of [`${root}/e2e-no-such-page`, `${appHost}/e2e-no-such-page`]) {
      await page.goto(address);
      await expect(page.getByRole('heading', { level: 1, name: 'Page not found' })).toBeVisible({ timeout: 30_000 });
      await expect(page).toHaveTitle('Page not found · Base');
      await page.getByRole('link', { name: 'Go to your projects' }).click();
      await expect(page).toHaveURL((url) => url.pathname === `/platform/${platformKey}`, { timeout: 30_000 });
    }
    await page.goto(`${appHost}/projects/999999999`);
    await expect(page.getByText('This project isn’t on this platform.')).toBeVisible({ timeout: 30_000 });
  });

  test('PROJ-14 · at desktop width a page header starts on the line of the top bar’s first control', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    /** The left edges of the top bar's first control and of what starts the page header. */
    const edges = () =>
      page.evaluate(() => {
        const bar = document.querySelector('header button')!.getBoundingClientRect().left;
        const title = document.querySelector('#main-content h1')!;
        const start = title.parentElement!.parentElement!.firstElementChild!.getBoundingClientRect().left;
        return { bar: Math.round(bar), start: Math.round(start) };
      });
    await page.goto(projectsPage);
    await expect(page.getByRole('heading', { level: 1, name: 'Projects' })).toBeVisible({ timeout: 30_000 });
    const list = await edges();
    expect(list.start, 'the projects header').toBe(list.bar);
    await startProject(page, description('a page that says hello'));
    await expect(composer(page)).toBeVisible({ timeout: 60_000 });
    const project = await edges();
    expect(project.start, 'a project’s header').toBe(project.bar);
  });

  test('PROJ-15 · a request to an older project moves it to the top of the list', async ({ page }) => {
    const older = await startProject(page, description('a page that says hello'));
    await startProject(page, description('a page that says goodbye'));
    // Answered here: the request's start is what moves the project, and no build is spent on it.
    await answerRequests(page, (ws) => {
      turnStarts(ws);
      ws.send(JSON.stringify({ data: 'Nothing to change.' }));
      ws.send(JSON.stringify({ data: '', eos: true }));
    });
    await page.goto(projectUrl(older));
    await readyToSend(page);
    await composer(page).press('Enter');
    await expect.poll(async () => (await heldRequest(page, older))?.endedAt ?? null, { timeout: 60_000 }).not.toBeNull();
    await page.goto(projectsPage);
    await expect(rows(page).first()).toHaveAttribute('href', `/platform/${platformKey}/projects/${older}`, { timeout: 60_000 });
  });

  test('PROJ-16 · a project whose owner’s records can’t be read says why, and the rest of the list loads', async ({ page }) => {
    // One more row, of an owner the platform no longer knows: their records are refused.
    await page.route(/\/api\/ai-mentor\/orgs\/[^/]+\/projects\/\?/, async (route) => {
      const real = await (await route.fetch()).json();
      const base = real.results.find((r: { name: string }) => r.name.startsWith('E2E '));
      const theirs = { ...base, id: 999_999_999, name: 'E2E a project of someone gone', owner_username: 'e2e-gone' };
      // Once: Shared with me reads the list to its end.
      const first = new URL(route.request().url()).searchParams.get('offset') === '0';
      route.fulfill({ json: { ...real, count: real.count + 1, results: first ? [...real.results, theirs] : real.results } });
    });
    await page.route(/\/platform-metadata\/\?.*username=e2e-gone/, (route) => route.fulfill({ status: 404, json: { detail: 'Not found.' } }));
    await page.goto(projectsPage);
    await expect(rows(page).first()).toBeVisible({ timeout: 60_000 });
    await expect(list(page).getByRole('alert')).toHaveCount(0);
    await page.getByRole('button', { name: 'Shared with me' }).click();
    const gone = rows(page).filter({ hasText: 'E2E a project of someone gone' });
    // Shared with me reads the platform's list for other builders' projects first.
    await expect(gone.locator('[data-tone]')).toHaveText('Details didn’t load', { timeout: 60_000 });
    await expect(gone).toContainText('That’s no longer on this platform.');
  });

  test('PROJ-17 · a change another write undid on the platform is written again, and nothing goes wrong', async ({ page }) => {
    const id = await startProject(page, description('a page that says hello'));
    await answerNothing(page);
    const undo = await undoWrites(page, `base:project:${id}`, true);
    await page.goto(projectUrl(id));
    await readyToSend(page);
    undo.armed = true;
    await composer(page).press('Enter');
    // Read back a few seconds after the request's writes, found gone, and written again.
    await expect.poll(() => undo.rewrites, { timeout: 60_000 }).toBeGreaterThan(0);
    await expect.poll(async () => (await heldRequest(page, id))?.endedAt ?? null, { timeout: 30_000 }).not.toBeNull();
    // Read back once more and kept: there is nothing to name.
    await page.waitForTimeout(8_000);
    await expect(page.getByText(/wasn’t kept on the platform/)).toHaveCount(0);
  });

  test('PROJ-18 · a change the platform keeps undoing is named on its project', async ({ page }) => {
    const id = await startProject(page, description('a page that says hello'));
    await answerNothing(page);
    const undo = await undoWrites(page, `base:project:${id}`, false);
    await page.goto(projectUrl(id));
    await readyToSend(page);
    undo.armed = true;
    await composer(page).press('Enter');
    await expect(
      page.getByText('A change to this project wasn’t kept on the platform. Something else is already in progress. Try again in a moment.'),
    ).toBeVisible({ timeout: 60_000 });
    expect(undo.rewrites).toBeGreaterThanOrEqual(3);
  });
});

test.describe('projects journey: a member', () => {
  test.skip(!process.env.PLAYWRIGHT_MEMBER_USERNAME, 'no member account in e2e/.env.development: pnpm e2e:accounts creates one');
  test.use({
    storageState: async ({ browserName }, use) => {
      await use(`playwright/.auth/member-${browserName}.json`);
    },
  });

  test('PROJ-06 · a member is told building needs an admin, sees no project, and the platform refuses them the list', async ({ page }) => {
    await page.goto(appHost);
    await expect(page.getByRole('heading', { name: 'Building here needs an admin' })).toBeVisible({ timeout: 30_000 });
    await expect(list(page)).toHaveCount(0);
    await page.goto(projectUrl(1));
    await expect(page.getByRole('heading', { name: 'Building here needs an admin' })).toBeVisible({ timeout: 30_000 });
    const listed = await asUser(page, 'GET', `/api/ai-mentor/orgs/${platformKey}/projects/?shared=true&limit=5`);
    expect(listed.status).toBe(403);
  });
});
