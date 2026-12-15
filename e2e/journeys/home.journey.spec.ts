import { test, expect, appHost as root, platformKey } from './helpers';
import type { Page } from '@playwright/test';
import { BUILD_MS, composer, readyToSend, versionReady } from './build-helpers';
import { expectSoundAt412 } from './a11y';

/**
 * Home journey — Home greets the builder and starts a project from a description or a template;
 * the Templates page searches and filters them (spec 002: HOME-01 to HOME-04, TPL-01 to TPL-06).
 */
// Every page lives under the platform, named here so the ledger sees the path.
const appHost = `${root}/platform/${platformKey}`;
const templatesPage = `${appHost}/templates`;

/** The account's name as the platform would answer it. */
async function nameIs(page: Page, name: string) {
  await page.route(/\/api\/core\/users\/metadata\/proxy\//, async (route) => {
    if (route.request().method() !== 'GET') return route.continue();
    const real = await route.fetch();
    route.fulfill({ response: real, json: { ...(await real.json().catch(() => ({}))), name } });
  });
}

const gallery = (page: Page) => page.getByRole('region', { name: 'Start from a template' });
/** Template cards: the buttons of the page's lists, each named by its name and summary. */
const cards = (page: Page) => page.locator('#main-content').getByRole('listitem').getByRole('button');
/** The card of the template named `name`, never the filter chip of the same name. */
const card = (page: Page, name: string) => cards(page).filter({ has: page.getByText(name, { exact: true }) });

test.describe('home journey', () => {
  test('HOME-01 · Home greets the builder by first name with the description box', async ({ page }) => {
    await nameIs(page, 'Ada Lovelace');
    await page.goto(appHost);
    await expect(page.getByRole('heading', { level: 1, name: 'What are we building, Ada?' })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByLabel('What do you want to build?')).toBeVisible();
    await expect(page).toHaveTitle('Home · Base');
    await expectSoundAt412(page, '#main-content');
  });

  test('HOME-02 · an account with no name is greeted without one, never by username or email', async ({ page }) => {
    await nameIs(page, '');
    await page.goto(appHost);
    await expect(page.getByRole('heading', { level: 1, name: 'What are we building?' })).toBeVisible({ timeout: 30_000 });
  });

  test('HOME-03 · a description typed on Home starts a project as the Projects page did', async ({ page }) => {
    test.setTimeout(5 * 60_000);
    await page.goto(appHost);
    await page.getByLabel('What do you want to build?').fill('E2E a page that says hello');
    await page.getByRole('button', { name: 'Start building' }).click();
    await page.waitForURL(/\/projects\/\d+/, { timeout: 180_000 });
    await expect(page.getByRole('region', { name: 'Chat' })).toBeVisible({ timeout: 60_000 });
  });

  test('HOME-04 · Home offers no image or video generation', async ({ page }) => {
    await page.goto(appHost);
    await expect(page.getByLabel('What do you want to build?')).toBeVisible({ timeout: 30_000 });
    await expect(page.locator('#main-content').getByText(/\b(image|video)\b/i)).toHaveCount(0);
  });

  test('TPL-01 · Home shows Base’s templates with name and one line, and Browse all opens Templates', async ({ page }) => {
    await page.goto(appHost);
    await expect(cards(page).first()).toBeVisible({ timeout: 30_000 });
    expect(await cards(page).count()).toBeGreaterThanOrEqual(3);
    await expect(cards(page).first()).toContainText(/\S+.*\n?.*\S+/);
    await gallery(page).getByRole('link', { name: 'Browse all' }).click();
    await expect(page).toHaveURL(/\/templates$/);
    await expect(page).toHaveTitle('Templates · Base');
    await expectSoundAt412(page, '#main-content');
  });

  test('TPL-02 · Templates searches and filters, says how many matched, and clears a search with no match', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(templatesPage);
    const count = page.getByText(/^\d+ templates?$/);
    await expect(count).toBeVisible({ timeout: 30_000 });
    const all = await cards(page).count();
    expect(all).toBeGreaterThanOrEqual(8);
    await page.getByRole('button', { name: 'Apps', exact: true }).click();
    await expect.poll(() => cards(page).count()).toBeLessThan(all);
    await page.getByRole('button', { name: 'Dashboards', exact: true }).click();
    await expect(cards(page)).toHaveCount(2);
    await expect(count).toHaveText('2 templates');
    await page.getByRole('button', { name: 'All', exact: true }).click();
    await page.getByRole('searchbox', { name: 'Search templates' }).fill('zzz-no-such');
    await expect(page.getByText('No template matches.')).toBeVisible();
    await page.getByRole('button', { name: 'Clear filters' }).click();
    await expect(cards(page)).toHaveCount(all);
  });

  test('HOME-05 · Home names a list of projects that failed, with a retry, never as none', async ({ page }) => {
    let fail = true;
    await page.route(/\/api\/ai-mentor\/orgs\/[^/]+\/projects\/\?/, (route) => (fail ? route.fulfill({ status: 503, body: '' }) : route.continue()));
    await page.goto(appHost);
    const recent = page.getByRole('region', { name: 'Recent projects' });
    const alert = recent.getByRole('alert');
    await expect(alert).toContainText('The projects didn’t load. The platform didn’t answer. Try again.', { timeout: 60_000 });
    fail = false;
    await alert.getByRole('button', { name: 'Try again' }).click();
    await expect(recent.getByRole('link').first()).toBeVisible({ timeout: 60_000 });
    await expect(alert).toHaveCount(0);
  });

  test('TPL-07 · a template’s project is named after the template, not by its brief’s first words', async ({ page }) => {
    test.setTimeout(5 * 60_000);
    await page.goto(templatesPage);
    await card(page, 'Blog').click();
    await page.waitForURL(/\/projects\/\d+/, { timeout: 180_000 });
    // "Blog", or "Blog 7" once the builder has others by that name.
    await expect(page.locator('#main-content h1').first()).toHaveText(/^Blog( \d+)?$/, { timeout: 60_000 });
    await expect(composer(page)).toHaveValue(/^A blog\./, { timeout: 30_000 });
  });

  test('TPL-05 · a template whose project fails to start is named with a retry, and nothing is created', async ({ page }) => {
    await page.route(/\/api\/ai-mentor\/orgs\/[^/]+\/users\/[^/]+\/projects\/$/, (route) =>
      route.request().method() === 'POST' ? route.fulfill({ status: 503, body: '' }) : route.continue(),
    );
    await page.goto(templatesPage);
    await cards(page).first().click();
    // Next's route announcer is an alert too.
    await expect(page.getByRole('alert').filter({ hasText: 'The platform didn’t answer' })).toBeVisible({ timeout: 120_000 });
    await expect(page).toHaveURL(/\/templates$/);
    await expect(cards(page).first()).toBeEnabled();
  });

  test('TPL-06 · at 412 px the filters fold into one control and nothing scrolls sideways', async ({ page }) => {
    await page.setViewportSize({ width: 412, height: 900 });
    await page.goto(templatesPage);
    await expect(cards(page).first()).toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole('button', { name: 'Dashboards', exact: true })).toBeHidden();
    // The fold-out's summary; each filter group has a hidden legend of the same word.
    await page.locator('summary').filter({ hasText: /^Filters$/ }).click();
    await expect(page.getByRole('button', { name: 'Dashboards', exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    await cards(page).last().scrollIntoViewIfNeeded();
    await expect(cards(page).last()).toBeInViewport();
  });

  test('TPL-03 · a template starts a project with its brief waiting alone, editable', async ({ page }) => {
    test.setTimeout(5 * 60_000);
    await page.goto(templatesPage);
    await card(page, 'Blog').click();
    await page.waitForURL(/\/projects\/\d+/, { timeout: 180_000 });
    await readyToSend(page);
    await expect(composer(page)).toHaveValue(/^A blog\./, { timeout: 30_000 });
    await composer(page).fill(`${await composer(page).inputValue()} Call it E2E Notes.`);
    await expect(composer(page)).toHaveValue(/E2E Notes\.$/);
  });

  test('TPL-04 · a version built from a template shows the template’s pages', async ({ page }) => {
    test.setTimeout(BUILD_MS + 5 * 60_000);
    await page.goto(templatesPage);
    await card(page, 'Blog').click();
    await page.waitForURL(/\/projects\/\d+/, { timeout: 180_000 });
    await readyToSend(page);
    await composer(page).fill(`${await composer(page).inputValue()} Name it E2E Notes.`);
    await composer(page).press('Enter');
    await versionReady(page, 1);
    const pane = page.getByRole('region', { name: 'Preview' });
    // The brief asks for an About page; the version's page list carries it.
    await expect(pane.getByLabel('Page', { exact: true }).locator('option[value="/about"]')).toHaveCount(1, { timeout: 60_000 });
  });
});
