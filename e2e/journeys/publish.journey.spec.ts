import { test, expect, appHost as root, platformKey, settleAuth } from './helpers';
import type { Page } from '@playwright/test';
import { submitLogin } from '../login';
import { BUILD_MS, asUser, composer, description, projectUrl, seedVersions, showsVersion, readyToSend, startProject, version } from './build-helpers';

/**
 * Publish journey — a ready version goes live at an address the builder chooses, a later version
 * follows it there, and the app comes down again (spec 001: PUB-01 to PUB-09). One project, built
 * twice, in one tab: the tab that publishes runs the publish. Live on the test platform, except
 * PUB-08, whose failed upload hosting cannot be steered into: its poll answers as hosting would.
 */
// Every page lives under the platform, named here so the ledger sees the path.
const appHost = `${root}/platform/${platformKey}`;

test.describe.configure({ mode: 'serial' });

/** A hosting deploy this page sent. */
const isDeploy = (method: string, url: string) => method === 'POST' && url.endsWith('/providers/vercel/hosting/deployment/');

test.describe('publish journey', () => {
  test.setTimeout(BUILD_MS + 5 * 60_000);
  let page: Page;
  let id = 0;
  let name = '';
  let address = '';
  let me = '';
  const deploys: string[] = [];

  /** The project's record as its owner keeps it (data-model.md Project). */
  const record = async () => {
    const { status, body } = await asUser(page, 'GET', `/api/core/users/platform-metadata/?platform_key=${platformKey}`);
    expect(status).toBe(200);
    return body.metadata[`base:project:${id}`] as { published: { hostingPk: number; siteUrl: string; version: number } | null; preview: { subdomain: string } };
  };
  const pane = () => page.getByRole('region', { name: 'Preview' });
  const dialog = () => page.getByRole('dialog', { name: /^Publish / });

  test.beforeAll(async ({ browser }, info) => {
    test.setTimeout(BUILD_MS + 5 * 60_000);
    page = await browser.newPage({ storageState: info.project.use.storageState as string });
    await settleAuth(page);
    page.on('request', (request) => {
      if (isDeploy(request.method(), request.url())) deploys.push(request.url());
    });
    me = await page.evaluate(() => JSON.parse(localStorage.getItem('userData') ?? '{}').user_nicename ?? '');
    // A project with one ready version.
    id = await startProject(page, description('a page that says hello'));
    name = (await page.getByRole('heading', { level: 1 }).and(page.locator(':not([data-testid="welcome-heading"])')).textContent())!.trim();
    await readyToSend(page);
    await composer(page).press('Enter');
    await expect(pane().getByText('Version 1', { exact: true })).toBeVisible({ timeout: BUILD_MS });
  });
  test.afterAll(() => page.close());

  test('PUB-01 · a ready version never published asks for its address, suggested from the project’s name', async () => {
    deploys.length = 0;
    await pane().getByRole('button', { name: 'Publish', exact: true }).click();
    await expect(dialog()).toBeVisible();
    const field = dialog().getByLabel('Address');
    const suggested = await field.inputValue();
    expect(suggested).toMatch(/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/);
    expect(suggested).toContain('a-page-that-says-hello');
    await expect(dialog().getByText(/^\.[a-z0-9.-]+$/)).toBeVisible();
  });

  test('PUB-02 · an address the platform does not allow is named beside the field, and nothing is sent', async () => {
    const field = dialog().getByLabel('Address');
    const publish = dialog().getByRole('button', { name: 'Publish', exact: true });
    for (const [typed, problem] of [
      ['', 'Choose an address.'],
      ['-my-app', 'Use lowercase letters, digits and dashes, up to 63 characters, starting and ending with a letter or digit.'],
      ['a'.repeat(64), 'Use lowercase letters, digits and dashes, up to 63 characters, starting and ending with a letter or digit.'],
      ['admin', 'That address is reserved. Choose another.'],
    ] as const) {
      await field.fill(typed);
      await publish.click();
      await expect(dialog().getByRole('alert')).toHaveText(problem);
      await expect(field).toHaveAttribute('aria-invalid', 'true');
      await expect(field).toHaveAccessibleDescription(problem);
    }
    expect(deploys).toEqual([]);
  });

  test('PUB-03 · an address someone already uses is named taken beside the field, and nothing is published', async () => {
    // The project's own preview holds its address.
    const taken = (await record()).preview.subdomain;
    await dialog().getByLabel('Address').fill(taken);
    await dialog().getByRole('button', { name: 'Publish', exact: true }).click();
    await expect(dialog().getByRole('alert')).toHaveText('Someone already uses that address. Choose another.', { timeout: 60_000 });
    expect((await record()).published).toBeNull();
  });

  test('PUB-07 · while a publish is in progress, publishing again starts no second one', async () => {
    address = `e2e-pub-${Date.now()}`;
    deploys.length = 0;
    await dialog().getByLabel('Address').fill(address);
    await dialog().getByRole('button', { name: 'Publish', exact: true }).click();
    await expect(dialog().getByText('Publishing version 1. It takes a few minutes; keep this tab open.')).toBeVisible({ timeout: 60_000 });
    await expect(dialog().getByRole('button', { name: 'Publish', exact: true })).toBeDisabled();
    // Closed and opened again, it still shows the one publish, and offers no second.
    await dialog().getByRole('button', { name: 'Close' }).first().click();
    await pane().getByRole('button', { name: 'Publish', exact: true }).click();
    await expect(dialog().getByText(/^Publishing version 1\./)).toBeVisible();
    await expect(dialog().getByRole('button', { name: 'Publish', exact: true })).toBeDisabled();
    await expect.poll(() => deploys.length).toBe(1);
  });

  test('PUB-10 · once a first publish is live, the dialog says only that, never that a version replaces itself', async () => {
    await expect(dialog().getByText('Version 1 is live.')).toBeVisible({ timeout: BUILD_MS });
    await expect(dialog()).not.toContainText('replaces');
  });

  test('PUB-04 · a free address goes live with its address as a link, and the app opens there and signs in', async ({ browser }) => {
    await expect(dialog().getByText('Version 1 is live.')).toBeVisible({ timeout: BUILD_MS });
    const link = dialog().getByRole('link', { name: new RegExp(`^${address}\\.`) });
    const site = (await link.getAttribute('href'))!;
    expect(site).toMatch(new RegExp(`^https://${address}\\.`));
    await dialog().getByRole('button', { name: 'Close' }).first().click();
    await expect(pane().getByText('Live', { exact: true })).toBeVisible();
    await expect(pane().getByText('version 1', { exact: true })).toBeVisible();
    expect((await record()).published).toMatchObject({ version: 1, siteUrl: site });

    // At its address, as a visitor: the app sends them to sign in and comes back signed in.
    const app = await browser.newPage({ storageState: { cookies: [], origins: [] } });
    await app.goto(site);
    await app.waitForURL((url) => !url.href.startsWith(site), { timeout: 60_000 });
    await submitLogin(app, process.env.PLAYWRIGHT_USERNAME!, process.env.PLAYWRIGHT_PASSWORD!);
    await app.waitForURL((url) => url.href.startsWith(site) && !url.pathname.startsWith('/sso-login'), { timeout: 90_000 });
    await expect(app.locator('body')).not.toBeEmpty();
    await app.close();
  });

  test('PUB-08 · a publish that fails is named with Try again, and the address keeps serving what it served', async () => {
    // A newer ready version: the agent makes a change.
    await composer(page).fill('Change the page’s heading to “Hello from Base”.');
    await composer(page).press('Enter');
    await expect(pane().getByText('Version 2', { exact: true })).toBeVisible({ timeout: BUILD_MS });
    const { published } = await record();
    // Hosting refuses this upload: the poll of the published project says the push failed.
    const poll = new RegExp(`/hosting/deployment/${published!.hostingPk}/$`);
    await page.route(poll, (route) =>
      route.request().method() === 'GET'
        ? route.fulfill({ json: { id: published!.hostingPk, name: 'x', site_url: published!.siteUrl, push_state: 'failed', push_error: 'e2e: the upload was refused', last_deployment_id: '' } })
        : route.continue(),
    );
    await pane().getByRole('button', { name: 'Publish changes' }).click();
    await dialog().getByRole('button', { name: 'Publish changes' }).click();
    const host = published!.siteUrl.replace(/^https:\/\//, '').replace(/\/$/, '');
    await expect(dialog().getByRole('alert')).toContainText(`Version 2 didn’t go live: the upload to hosting failed. ${host} still serves version 1.`, { timeout: 120_000 });
    await expect(dialog().getByRole('button', { name: 'Try again' })).toBeEnabled();
    await page.unroute(poll);
    expect((await record()).published).toMatchObject({ version: 1 });
    expect((await page.request.get(published!.siteUrl)).status()).toBe(200);
  });

  test('PUB-05 · a newer ready version shows as changes not published, and publishing them puts it live at the same address', async () => {
    await dialog().getByRole('button', { name: 'Close' }).first().click();
    await expect(pane().getByText('Changes not published')).toBeVisible();
    const before = (await record()).published!;
    await pane().getByRole('button', { name: 'Publish changes' }).click();
    await expect(dialog().getByText(`Version 2 replaces version 1 at ${before.siteUrl.replace(/^https:\/\//, '').replace(/\/$/, '')}.`)).toBeVisible();
    await dialog().getByRole('button', { name: 'Try again' }).click();
    await expect(dialog().getByText('Version 2 is live.')).toBeVisible({ timeout: BUILD_MS });
    await dialog().getByRole('button', { name: 'Close' }).first().click();
    await expect(pane().getByText('Changes not published')).toHaveCount(0);
    expect((await record()).published).toMatchObject({ version: 2, siteUrl: before.siteUrl, hostingPk: before.hostingPk });
  });

  test('PUB-09 · a member is never offered publishing, and the platform refuses one asked for directly', async ({ browser }) => {
    test.skip(!process.env.PLAYWRIGHT_MEMBER_USERNAME, 'no member account in e2e/.env.development: pnpm e2e:accounts creates one');
    const { published } = await record();
    const member = await browser.newPage({ storageState: `playwright/.auth/member-${test.info().project.use.browserName ?? 'chromium'}.json` });
    await member.goto(`${appHost}/projects/${id}`);
    await expect(member.getByRole('heading', { name: 'Building here needs an admin' })).toBeVisible({ timeout: 30_000 });
    await expect(member.getByRole('button', { name: /^Publish/ })).toHaveCount(0);
    await expect(member.getByRole('button', { name: 'Take down' })).toHaveCount(0);
    const memberName = await member.evaluate(() => JSON.parse(localStorage.getItem('userData') ?? '{}').user_nicename ?? '');
    expect(memberName).not.toBe('');
    // Asked directly: a deploy as the member, and taking the admin's app down.
    const deployed = await asUser(member, 'POST', `/api/ai-mentor/orgs/${platformKey}/users/${memberName}/providers/vercel/hosting/deployment/`, {});
    expect(deployed.status).toBe(403);
    const removed = await asUser(member, 'DELETE', `/api/ai-mentor/orgs/${platformKey}/users/${me}/providers/vercel/hosting/deployment/${published!.hostingPk}/`);
    expect(removed.status).toBe(403);
    await member.close();
    expect((await page.request.get(published!.siteUrl)).status()).toBe(200);
  });

  test('PUB-06 · taking the app down frees its address and keeps the project, and publishing again asks for an address', async () => {
    const { published } = await record();
    await pane().getByRole('button', { name: 'Take down' }).click();
    const confirm = page.getByRole('dialog', { name: `Take ${name} down?` });
    await expect(confirm).toContainText(`${published!.siteUrl.replace(/^https:\/\//, '').replace(/\/$/, '')} stops serving the app`);
    await confirm.getByRole('button', { name: 'Take down' }).click();
    await expect(confirm).toBeHidden({ timeout: 60_000 });
    expect((await record()).published).toBeNull();
    await expect.poll(async () => (await page.request.get(published!.siteUrl, { failOnStatusCode: false })).status(), { timeout: 120_000 }).not.toBe(200);
    // The project and its versions stay; the next publish starts from an address again.
    await expect(pane().getByRole('button', { name: 'Versions (2)' })).toBeVisible();
    await pane().getByRole('button', { name: 'Publish', exact: true }).click();
    await expect(dialog().getByLabel('Address')).toBeVisible();
    await dialog().getByRole('button', { name: 'Cancel' }).click();
  });
});

test.describe('publish journey: a long name', () => {
  test('PUB-11 · a name longer than a suggested address holds is cut at a whole word', async ({ page }) => {
    test.setTimeout(5 * 60_000);
    const id = await startProject(page, description('a booking page for a small yoga studio, with its classes, prices, teachers and a sign-up form'));
    await seedVersions(page, id, [version(1, { status: 'ready' })], 1);
    await page.goto(projectUrl(id));
    await showsVersion(page, 1);
    const name = (await page.locator('#main-content h1').first().textContent())!.trim();
    const words = name.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    await page.getByRole('region', { name: 'Preview' }).getByRole('button', { name: 'Publish', exact: true }).click();
    const suggested = await page.getByRole('dialog', { name: /^Publish / }).getByLabel('Address').inputValue();
    expect(suggested.length).toBeGreaterThan(0);
    expect(words.length, 'the suggestion had to shorten the name').toBeGreaterThan(suggested.length);
    expect(`${words}-`.startsWith(`${suggested}-`), `${suggested} ends at a whole word of ${words}`).toBe(true);
  });
});
