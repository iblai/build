import { test, expect, appHost as root, platformKey, settleAuth } from './helpers';
import { submitLogin } from '../login';
import {
  BUILD_MS,
  asUser,
  composer,
  description,
  orgMetadata,
  projectUrl,
  readyToSend,
  attachments,
  setOnboarded,
  startProject,
  usernameOf,
  versionReady,
} from './build-helpers';

/**
 * Build roles journey — who may build and how a project reads to everyone else (spec 001:
 * BUILD-12, BUILD-14 to BUILD-17): another admin reads a project read-only, a member is refused by
 * the platform itself, a phone and a keyboard reach every control, and a built app changes nothing
 * on the platform but its own deploys. Live on the test platform.
 */
// Every page lives under the platform, named here so the ledger sees the path.
const appHost = `${root}/platform/${platformKey}`;

/** The signed-in user's username, as the SDK keeps it. */

test.describe('build roles journey: another admin', () => {
  test.setTimeout(5 * 60_000);
  test.skip(
    !process.env.PLAYWRIGHT_ADMIN2_USERNAME || !process.env.PLAYWRIGHT_ADMIN2_PASSWORD,
    'no second admin in e2e/.env.development: pnpm e2e:accounts creates one',
  );
  test.use({
    storageState: async ({ browserName }, use) => {
      await use(`playwright/.auth/admin2-${browserName}.json`);
    },
  });

  test('BUILD-12 · another admin reads a project read-only, with who can continue it, and cannot send', async ({ browser, page }, info) => {
    // The project is the main admin's, started in their own session.
    const admin = await browser.newPage({ storageState: info.project.use.storageState as string });
    await settleAuth(admin);
    const owner = await usernameOf(admin);
    const id = await startProject(admin, description('a page that says hello'));
    await admin.close();

    // The onboarding journey resets this account's answers; its welcome dialog has a Continue of its own.
    await settleAuth(page);
    await setOnboarded(page, true);
    await page.goto(projectUrl(id));
    await expect(page.getByText(`Only ${owner} can continue this project.`)).toBeVisible({ timeout: 60_000 });
    await expect(page.locator('#chat-input-textarea:enabled')).toHaveCount(0);
    await expect(attachments(page)).toHaveCount(0);
    for (const name of ['Stop', 'Continue', 'Try again', 'Fix it', 'Publish']) {
      await expect(page.getByRole('button', { name, exact: true })).toHaveCount(0);
    }
  });
});

test.describe('build roles journey: a member', () => {
  test.skip(
    !process.env.PLAYWRIGHT_MEMBER_USERNAME || !process.env.PLAYWRIGHT_MEMBER_PASSWORD,
    'no member account in e2e/.env.development: pnpm e2e:accounts creates one',
  );
  test.use({
    storageState: async ({ browserName }, use) => {
      await use(`playwright/.auth/member-${browserName}.json`);
    },
  });

  test('BUILD-14 · a member is never offered a build, and the platform refuses one asked for directly', async ({ page }) => {
    await page.goto(appHost);
    await expect(page.getByRole('heading', { name: 'Building here needs an admin' })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByLabel('What do you want to build?')).toHaveCount(0);
    await page.goto(`${appHost}/projects/1`);
    await expect(page.getByRole('heading', { name: 'Building here needs an admin' })).toBeVisible({ timeout: 30_000 });

    // Asking the platform itself: creating Base's agent, then changing the one that builds.
    const me = await usernameOf(page);
    expect(me).not.toBe('');
    const created = await asUser(page, 'POST', `/api/ai-mentor/orgs/${platformKey}/users/${me}/mentor-with-settings/`, {
      template_name: 'ai-mentor',
      new_mentor_name: 'e2e-member-refused',
    });
    expect(created.status).toBe(403);
    const base = ((await orgMetadata(page)).apps as Record<string, Record<string, string>> | undefined)?.base;
    if (base?.builderAgentId) {
      const changed = await asUser(page, 'PUT', `/api/ai-mentor/orgs/${platformKey}/users/${me}/mentors/${base.builderAgentId}/settings/`, {
        allow_anonymous: true,
      });
      expect(changed.status).toBe(403);
    }
  });
});

test.describe('build roles journey: the builder on a phone', () => {
  test.setTimeout(5 * 60_000);
  test.use({ hasTouch: true });

  test('BUILD-15 · at 412 px chat and preview are two views, nothing scrolls sideways, and every control is a touch target', async ({ page }) => {
    await page.setViewportSize({ width: 412, height: 915 });
    await startProject(page, description('a page that says hello'));
    const views = page.getByRole('tablist', { name: 'Chat and preview' });
    await expect(views).toBeVisible({ timeout: 60_000 });
    await expect(page.getByRole('region', { name: 'Chat' })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Preview' })).toBeHidden();
    await views.getByRole('tab', { name: 'Preview' }).tap();
    await expect(page.getByRole('region', { name: 'Preview' })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Chat' })).toBeHidden();
    await expect(views.getByRole('tab', { name: 'Preview' })).toHaveAttribute('aria-selected', 'true');
    await views.getByRole('tab', { name: 'Chat' }).tap();
    for (const tab of await views.getByRole('tab').all()) expect((await tab.boundingBox())!.height).toBeGreaterThanOrEqual(40);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test('BUILD-24 · at 412 px the chat’s frame starts and ends on the lines of the project’s title', async ({ page }) => {
    await page.setViewportSize({ width: 412, height: 915 });
    await startProject(page, description('a page that says hello'));
    await expect(composer(page)).toBeVisible({ timeout: 60_000 });
    const edges = await page.evaluate(() => {
      // The title's lines: the content box of the header row that holds it.
      const row = document.querySelector('#main-content h1')!.parentElement!.parentElement!.parentElement!;
      const rect = row.getBoundingClientRect();
      const pad = getComputedStyle(row);
      const title = { left: rect.left + parseFloat(pad.paddingLeft), right: rect.right - parseFloat(pad.paddingRight) };
      // The chat's frame as painted: the outermost box with a border inside the Chat region.
      const region = document.querySelector('[aria-label="Chat"]')!;
      let frame: Element | null = null;
      for (let e: Element | null = document.querySelector('#chat-input-textarea'); e && e !== region; e = e.parentElement)
        if (parseFloat(getComputedStyle(e).borderLeftWidth) > 0) frame = e;
      const painted = frame!.getBoundingClientRect();
      return { title: [Math.round(title.left), Math.round(title.right)], box: [Math.round(painted.left), Math.round(painted.right)] };
    });
    expect(edges.box).toEqual(edges.title);
  });
});

test.describe('build roles journey: the builder', () => {
  test('BUILD-16 · from the keyboard alone the builder sends, stops the agent and moves between chat and preview', async ({ page }) => {
    test.setTimeout(10 * 60_000);
    await page.setViewportSize({ width: 412, height: 915 });
    await startProject(page, description('a page that says hello'));
    await readyToSend(page);

    // Tab from the views to the composer, and send with Enter.
    await page.getByRole('tab', { name: 'Chat' }).focus();
    for (let i = 0; i < 40 && !(await composer(page).evaluate((el) => el === document.activeElement)); i++) await page.keyboard.press('Tab');
    await expect(composer(page)).toBeFocused();
    await page.keyboard.press('Enter');

    // Back to Stop, named with its visible text, and press it.
    const stop = page.getByRole('button', { name: 'Stop', exact: true });
    await expect(stop).toBeEnabled({ timeout: 120_000 });
    for (let i = 0; i < 40 && !(await stop.evaluate((el) => el === document.activeElement)); i++) await page.keyboard.press('Shift+Tab');
    await expect(stop).toBeFocused();
    await expect(stop).toHaveText('Stop');
    await page.keyboard.press('Enter');
    await expect(page.getByText(/Stopping after the agent’s current step…|Stopped\. The request ended without a new version\./)).toBeVisible();

    // The views: Preview from the keyboard.
    const preview = page.getByRole('tab', { name: 'Preview' });
    for (let i = 0; i < 40 && !(await preview.evaluate((el) => el === document.activeElement)); i++) await page.keyboard.press('Shift+Tab');
    await expect(preview).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('region', { name: 'Preview' })).toBeVisible();
  });

  test('BUILD-17 · an app that needs its own agent changes nothing on the platform, and its first run picks or creates one', async ({ page, browser }) => {
    test.setTimeout(BUILD_MS + 10 * 60_000);
    const me = await usernameOf(page);
    // The platform's agents; a refused read (the search rate-limits) is retried, never read as none.
    const agents = async () => {
      let read: Awaited<ReturnType<typeof asUser>> | null = null;
      const list = `/api/search/orgs/${platformKey}/users/${me}/mentors/?limit=100`;
      await expect.poll(async () => (read = await asUser(page, 'GET', list)).status, { timeout: 120_000, intervals: [10_000] }).toBe(200);
      read = read!;
      const rows = (Array.isArray(read.body) ? read.body : (read.body?.results ?? [])) as { unique_id: string }[];
      expect(rows.length).toBeGreaterThan(0);
      return rows.map((row) => row.unique_id);
    };
    // Other apps' runs share the test platform: only an agent this builder made counts.
    const madeHere = async (since: string[]) => {
      const made: string[] = [];
      for (const id of (await agents()).filter((id) => !since.includes(id))) {
        const { status, body } = await asUser(page, 'GET', `/api/ai-mentor/orgs/${platformKey}/users/${me}/mentors/${id}/settings/`);
        expect(status).toBe(200);
        if (body.created_by === me) made.push(id);
      }
      return made;
    };
    const before = await agents();
    const settings = (await orgMetadata(page)) as Record<string, unknown>;

    await startProject(page, description('a help desk where customers ask an AI agent about their orders'));
    await readyToSend(page);
    await composer(page).press('Enter');
    await versionReady(page, 1);
    const pane = page.getByRole('region', { name: 'Preview' });
    const site = (await pane.locator('iframe').getAttribute('src'))!;

    expect(await madeHere(before)).toEqual([]);
    // The platform's own settings are as they were, and no app's namespace was added.
    // Other apps' namespaces (an SIS's `sis`) change under their own runs, so only their names are compared.
    const after = (await orgMetadata(page)) as Record<string, unknown>;
    const own = (m: Record<string, unknown>) => Object.fromEntries(Object.entries(m).filter(([, v]) => v === null || typeof v !== 'object'));
    expect(Object.keys(after).sort()).toEqual(Object.keys(settings).sort());
    expect(own(after)).toEqual(own(settings));
    expect(Object.keys(after.apps as object).sort()).toEqual(Object.keys(settings.apps as object).sort());

    // The built app, in its own tab, signs in like any app and opens on its first-run screen.
    const app = await browser.newPage({ storageState: { cookies: [], origins: [] } });
    await app.goto(`${site}/setup`);
    await app.waitForURL((url) => !url.href.startsWith(site), { timeout: 60_000 });
    await submitLogin(app, process.env.PLAYWRIGHT_USERNAME!, process.env.PLAYWRIGHT_PASSWORD!);
    // The SDK's first sign-in can bounce through the login page again, even after /setup showed,
    // and land on the home page: back to /setup and its first step until the second one holds.
    // The agent words the vibe-starter's screens for its app ("What is this help desk called?").
    const named = app.getByRole('heading', { name: /^What is this .+ called\?$/ });
    const createAgent = app.getByRole('button', { name: /\bcreate\b/i });
    await expect(async () => {
      await app.waitForURL((url) => url.href.startsWith(site) && !url.pathname.startsWith('/sso-login'), { timeout: 30_000 });
      if (new URL(app.url()).pathname !== '/setup') await app.goto(`${site}/setup`);
      await expect(named).toBeVisible({ timeout: 20_000 });
      await app.getByRole('textbox').first().fill('E2E help desk');
      await app.getByRole('button', { name: 'Continue' }).click({ timeout: 10_000 });
      await expect(createAgent).toBeVisible({ timeout: 20_000 });
    }).toPass({ timeout: 240_000 });
    await app.close();
    expect(await madeHere(before)).toEqual([]);
  });

  test('BUILD-21 · the chat keeps its full width: it offers no canvas, and none opens in it', async ({ page }) => {
    test.setTimeout(5 * 60_000);
    await startProject(page, description('a page that says hello'));
    await expect(composer(page)).toBeVisible({ timeout: 60_000 });
    const chat = page.getByRole('region', { name: 'Chat' });
    await expect(chat.getByRole('button', { name: 'Canvas', exact: true })).toHaveCount(0);
    // A turn that hands a file over streams it as an artifact: the SDK's own events, as a live turn sends them.
    await page.evaluate(() => {
      const detail = { artifactId: '990001', title: 'app.zip', fileExtension: 'zip', isUpdate: false };
      window.dispatchEvent(new CustomEvent('artifact-stream-start', { detail }));
      window.dispatchEvent(new CustomEvent('artifact-stream-end', { detail: { ...detail, content: '' } }));
    });
    await page.waitForTimeout(2_000);
    await expect(chat.getByRole('textbox', { name: 'Text editor' })).toHaveCount(0);
  });

  test('BUILD-22 · the chat names the agent Base, never its internal name', async ({ page }) => {
    test.setTimeout(5 * 60_000);
    await startProject(page, description('a page that says hello'));
    await expect(composer(page)).toBeVisible({ timeout: 60_000 });
    const chat = page.getByRole('region', { name: 'Chat' });
    await expect(chat.getByRole('heading', { name: 'Base', exact: true })).toBeVisible({ timeout: 30_000 });
    await expect(chat.getByText('base-builder')).toHaveCount(0);
  });

  test('BUILD-23 · Base’s instructions name each version’s file anew, without code the platform could change, and share the path it prints', async ({ page }) => {
    test.setTimeout(5 * 60_000);
    await startProject(page, description('a page that says hello'));
    const me = await usernameOf(page);
    const apps = (await orgMetadata(page)).apps as Record<string, Record<string, string>>;
    const settings = `/api/ai-mentor/orgs/${platformKey}/users/${me}/mentors/${apps.base.builderAgentId}/settings/`;
    const { status, body } = await asUser(page, 'GET', settings);
    expect(status).toBe(200);
    // As Base wrote it: with no braces, the platform keeps the command whole, and the file is named app-<time>.zip (BUILD-26).
    expect(body.system_prompt).toContain('out = "/workspace/.cache/out/app-" + time.strftime("%Y%m%d-%H%M%S", time.gmtime()) + ".zip"');
    expect(body.system_prompt).toContain('then call share_files with the path it prints.');
  });
});
