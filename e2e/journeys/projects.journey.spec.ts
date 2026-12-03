import { test, expect, appHost as root, platformKey, settleAuth } from './helpers';
import type { Page } from '@playwright/test';
import { asUser, composer, description, projectUrl, starterChip, startProject } from './build-helpers';

/** The request the platform holds for project `id`, as its owner keeps it. */
async function heldRequest(page: Page, id: number) {
  const { status, body } = await asUser(page, 'GET', `/api/core/users/platform-metadata/?platform_key=${platformKey}`);
  return status === 200 ? (body.metadata[`base:project:${id}`]?.request ?? null) : null;
}

/**
 * Projects journey — Base opens on every project of the platform, each opens where it was left,
 * and only an admin sees them (spec 001: PROJ-01 to PROJ-09). Live on the test platform, which
 * the build and publish journeys fill with projects in every state. It cannot be emptied or made
 * to fail on demand, so PROJ-03 and PROJ-07 answer the list as the platform would.
 */
// Every page lives under the platform, named here so the ledger sees the path.
const appHost = `${root}/platform/${platformKey}`;

const list = (page: Page) => page.getByRole('region', { name: 'On this platform' });
const rows = (page: Page) => list(page).getByRole('link');

/** Sends a project's first request and waits until the agent works on it. */
async function startRequest(page: Page, what: string) {
  const id = await startProject(page, description(what));
  await expect(starterChip(page)).toHaveAttribute('data-status', 'success', { timeout: 60_000 });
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
    await page.goto(appHost);
    await expect(rows(page).first()).toBeVisible({ timeout: 60_000 });
    // The newest project leads, with no version yet.
    await expect(rows(page).first()).toHaveAttribute('href', `/platform/${platformKey}/projects/${id}`);
    await expect(rows(page).first()).toContainText(/Started .+ · by /);
    await expect(rows(page).first()).toContainText('No version yet');
    // A built project names its latest version and its state.
    const built = rows(page).filter({ hasText: /Version \d+ · / }).first();
    await expect(built).toBeVisible();
    await expect(built).toContainText(/Ready|Published|Changes not published|Last version failed|Preparing a version/);
    // The box that starts a project is on the same screen, below the list.
    const box = page.getByLabel('What do you want to build?');
    expect((await box.boundingBox())!.y).toBeGreaterThan((await list(page).boundingBox())!.y);
  });

  test('PROJ-02 · a project opens from the list with its chat and its latest ready version in the preview', async ({ page }) => {
    await page.goto(appHost);
    const built = rows(page).filter({ hasText: /Version \d+ · / }).filter({ hasText: /Ready|Published|Changes not published/ }).first();
    await expect(built).toBeVisible({ timeout: 60_000 });
    const name = (await built.locator('.truncate').textContent())!.trim();
    await built.click();
    await page.waitForURL(/\/projects\/\d+/);
    await expect(page.getByRole('heading', { level: 1, name })).toBeVisible({ timeout: 60_000 });
    await expect(page.getByRole('region', { name: 'Chat' })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Preview' }).getByText(/^Version \d+$/)).toBeVisible({ timeout: 60_000 });
    await expect(page.getByRole('region', { name: 'Preview' }).getByTitle(`Preview of ${name}`)).toHaveAttribute('src', /^https:\/\//);
  });

  test('PROJ-03 · a platform with no projects says there are none yet, and offers the description box', async ({ page }) => {
    await page.route(/\/api\/ai-mentor\/orgs\/[^/]+\/projects\/\?/, (route) => route.fulfill({ json: { count: 0, next: null, previous: null, results: [] } }));
    await page.goto(appHost);
    await expect(list(page).getByText('No projects yet')).toBeVisible({ timeout: 60_000 });
    await expect(list(page).getByText('Describe an app below and Base builds it here.')).toBeVisible();
    await expect(page.getByLabel('What do you want to build?')).toBeVisible();
  });

  test('PROJ-04 · past one page, the list offers the next', async ({ page }) => {
    await page.goto(appHost);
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
    await page.goto(`${root}/platform/${other}`);
    await expect(page).toHaveURL(new RegExp(`/platform/${other}$`));
    await expect(list(page)).toBeVisible({ timeout: 60_000 });
    expect(asked.length).toBeGreaterThan(0);
    for (const url of asked) expect(url).toContain(`/orgs/${other}/projects/`);
    for (const href of await rows(page).evaluateAll((links) => links.map((a) => a.getAttribute('href')))) expect(href).toContain(`/platform/${other}/`);
  });

  test('PROJ-07 · a list that fails to load is named with a retry, never shown empty', async ({ page }) => {
    let fail = true;
    await page.route(/\/api\/ai-mentor\/orgs\/[^/]+\/projects\/\?/, (route) => (fail ? route.fulfill({ status: 503, body: '' }) : route.continue()));
    await page.goto(appHost);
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
    await page.goto(appHost);
    const built = rows(page).filter({ hasText: /Version \d+ · / }).filter({ hasText: /Ready|Published|Changes not published/ }).first();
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
    await page.goto(appHost);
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
      await viewer.goto(appHost);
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
