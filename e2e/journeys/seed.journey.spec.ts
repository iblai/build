import { test, expect, appHost as root, platformKey, settleAuth } from './helpers';
import type { Browser, Page, TestInfo } from '@playwright/test';
import { BUILD_MS, answerRequests, asUser, attachments, composer, description, keepsEarlierChanges, orgMetadata, readyToSend, startProject, turnStarts, versionReady } from './build-helpers';

/**
 * Seed journey — a project starts from the builder's words alone, and Base's agent fetches ibl.ai's
 * base skills instead of a starter Base uploads (spec 007: SEED-01, SEED-05 to SEED-08, SEED-10 to
 * SEED-13; SEED-02 to SEED-04 ride on the build journey's one live project).
 */
// Every page lives under the platform, named here so the ledger sees the path.
const appHost = `${root}/platform/${platformKey}`;

type Apps = Record<string, Record<string, unknown>>;
const baseOf = async (page: Page) => ((await orgMetadata(page)).apps as Apps | undefined)?.base ?? {};

/** GET-merge-PUT of `apps.base`, as Base writes it. */
async function writeBase(page: Page, patch: Record<string, unknown>) {
  const metadata = await orgMetadata(page);
  const apps = (metadata.apps ?? {}) as Apps;
  const next = { ...metadata, apps: { ...apps, base: { ...apps.base, ...patch } } };
  const res = await asUser(page, 'PUT', `/api/core/orgs/${platformKey}/metadata/`, { metadata: next });
  expect(res.status).toBe(200);
}

/** A signed-in page for a test that stubs the chat socket: nothing removes a WebSocket route, so the stub must end with its page. */
async function stubPage(browser: Browser, info: TestInfo) {
  const own = await browser.newPage({ storageState: info.project.use.storageState as string });
  await settleAuth(own);
  return own;
}

test.describe.configure({ mode: 'serial' });

test.describe('seed journey', () => {
  test.setTimeout(10 * 60_000);
  let page: Page;
  let before: Record<string, unknown> = {};

  test.beforeAll(async ({ browser }, info) => {
    page = await browser.newPage({ storageState: info.project.use.storageState as string });
    await settleAuth(page);
    before = await baseOf(page);
  });
  test.afterAll(async () => {
    // The platform keeps a working setup whatever a test left behind.
    if (before.builderVersion) await writeBase(page, { builderVersion: before.builderVersion, machineCheckedAt: before.machineCheckedAt });
    await page.close();
  });

  test('SEED-08 · a machine that cannot fetch ibl.ai’s skills fails setup in Base’s words, and no build starts', async ({ browser }, info) => {
    test.skip(!before.builderAgentId, 'Base is not set up on this platform yet; the build journey sets it up.');
    await writeBase(page, { builderVersion: 'e2e-old' });
    const stubbed = await stubPage(browser, info);
    try {
      // The check's command runs, but its output holds no skills: GitHub unreachable or the network refused.
      // Answered without the platform: the check's socket never reaches it.
      await stubbed.routeWebSocket(/\/ws\/langflow\/(\?|$)/, (ws) => {
        ws.onMessage((message) => {
          if (!String(message).includes("Base's machine check:")) return;
          ws.send(JSON.stringify({ type: 'tool_call', value: { name: 'execute' } }));
          ws.send(JSON.stringify({ type: 'tool_call.end', value: { name: 'execute', result: "fatal: unable to access 'https://github.com/iblai/base/'" } }));
          ws.send(JSON.stringify({ data: '', eos: true }));
        });
      });
      await stubbed.goto(appHost);
      await stubbed.getByLabel('What do you want to build?').fill(description('a page that says hello'));
      await stubbed.getByRole('button', { name: 'Start building' }).click();
      await expect(stubbed.getByText('Base’s builder can’t reach ibl.ai’s skills on this platform', { exact: false })).toBeVisible({ timeout: 120_000 });
      expect(stubbed.url()).not.toMatch(/\/projects\/\d+/);
      expect((await baseOf(page)).builderVersion).toBe('e2e-old');
    } finally {
      await stubbed.close();
    }
  });

  test('SEED-07 · a platform set up by an older Base is brought up to date, its machine checked again, before the next build', async () => {
    await writeBase(page, { builderVersion: 'e2e-old' });
    const started = Date.now();
    await page.goto(appHost);
    await page.getByLabel('What do you want to build?').fill(description('a page that says hello'));
    await page.getByRole('button', { name: 'Start building' }).click();
    await expect(page.getByText('Checking that Base’s agent can fetch ibl.ai’s skills here…')).toBeVisible({ timeout: 60_000 });
    await page.waitForURL(/\/projects\/\d+/, { timeout: 300_000 });
    const base = await baseOf(page);
    expect(base.builderVersion).not.toBe('e2e-old');
    expect(Date.parse(String(base.machineCheckedAt))).toBeGreaterThanOrEqual(started - 60_000);
  });

  test('SEED-06 · setup leaves the agent’s machine with internet access and the check passed by fetching the skills', async () => {
    const base = await baseOf(page);
    const me = await page.evaluate(() => JSON.parse(localStorage.getItem('userData') ?? '{}').user_nicename ?? '');
    const settings = await asUser(page, 'GET', `/api/ai-mentor/orgs/${platformKey}/users/${me}/mentors/${base.builderAgentId}/settings/`);
    expect(settings.status).toBe(200);
    expect(settings.body).toMatchObject({ enable_virtual_machine: true, virtual_machine_egress: 'public' });
    expect(Date.parse(String(base.machineCheckedAt))).not.toBeNaN();
    before = base;
  });

  test('SEED-01 · the first request waits alone in the composer and goes out with no file', async ({ browser }, info) => {
    const stubbed = await stubPage(browser, info);
    try {
      const text = description('a page that says hello');
      // Answered here: the request's own payload is the check, and no build is spent on it. Routed before
      // the chat opens its socket, which the SDK does on mount: an open socket is never routed.
      const sent = await answerRequests(stubbed, (ws) => ws.send(JSON.stringify({ data: '', eos: true })));
      await startProject(stubbed, text);
      await readyToSend(stubbed);
      await composer(stubbed).press('Enter');
      const request = () => sent.find((frame) => String(frame.prompt).includes(text));
      await expect.poll(request, { timeout: 30_000 }).toBeTruthy();
      expect(request()!.file_references ?? []).toEqual([]);
      await expect(stubbed.getByRole('region', { name: 'Chat' }).locator('[data-testid="attachment-chip"]')).toHaveCount(0);
    } finally {
      await stubbed.close();
    }
  });

  test('SEED-12 · a request whose fetch of ibl.ai’s skills fails is named as failed, makes no version, and Try again sends it again', async ({ browser }, info) => {
    const stubbed = await stubPage(browser, info);
    try {
      // GitHub unreachable for one request (spec 007 Edge Cases): the clone fails and the agent stops. Answered
      // here, routed before the chat opens its socket.
      const clone = { id: 'e2e-fetch', name: 'execute', tool_input: { command: 'rm -rf /workspace/.cache/base && git clone --depth 1 --filter=blob:none --sparse https://github.com/iblai/base /workspace/.cache/base' } };
      const failed = "<stderr>fatal: unable to access 'https://github.com/iblai/base/': Could not resolve host: github.com</stderr>\n[Command failed with exit code 128]";
      const sent = await answerRequests(stubbed, (ws) => {
        turnStarts(ws);
        ws.send(JSON.stringify({ type: 'tool_call', value: clone }));
        ws.send(JSON.stringify({ type: 'tool_call.end', value: { ...clone, result: failed } }));
        ws.send(JSON.stringify({ data: 'I could not fetch ibl.ai’s skills, so I changed nothing.' }));
        ws.send(JSON.stringify({ data: '', eos: true }));
      });
      const text = description('a page that says hello');
      const id = await startProject(stubbed, text);
      await readyToSend(stubbed);
      await composer(stubbed).press('Enter');
      await expect(stubbed.getByRole('alert').filter({ hasText: 'The request failed: the agent couldn’t fetch ibl.ai’s skills, so it ended without a new version.' })).toBeVisible({ timeout: 30_000 });
      const held = async () => {
        const { status, body } = await asUser(stubbed, 'GET', `/api/core/users/platform-metadata/?platform_key=${platformKey}`);
        return status === 200 ? (body.metadata[`base:project:${id}`] ?? null) : null;
      };
      await expect.poll(async () => (await held())?.request?.outcome, { timeout: 30_000 }).toBe('failed');
      expect((await held()).latestVersion).toBe(0);
      await stubbed.getByRole('button', { name: 'Try again' }).click();
      await expect.poll(() => sent.filter((frame) => String(frame.prompt).includes(text)).length).toBe(2);
    } finally {
      await stubbed.close();
    }
  });

  test('SEED-13 · a request whose agent’s machine crashed is named so, never as a failed fetch, and Try again sends it again', async ({ browser }, info) => {
    const stubbed = await stubPage(browser, info);
    try {
      // The platform's own words when the machine crashed under the fetch (BUILD-02, 2026-12-08). Answered here,
      // routed before the chat opens its socket.
      const clone = { id: 'e2e-fetch', name: 'execute', tool_input: { command: 'rm -rf /workspace/.cache/base && git clone --depth 1 --filter=blob:none --sparse https://github.com/iblai/base /workspace/.cache/base' } };
      const crashed =
        'Error: the virtual machine is currently unavailable (it crashed and could not be restarted for this chat). Proceed without it or try again later. [Command failed with exit code 1]';
      const sent = await answerRequests(stubbed, (ws) => {
        turnStarts(ws);
        ws.send(JSON.stringify({ type: 'tool_call', value: clone }));
        ws.send(JSON.stringify({ type: 'tool_call.end', value: { ...clone, result: crashed } }));
        ws.send(JSON.stringify({ data: 'I could not fetch ibl.ai’s skills. No changes were made.' }));
        ws.send(JSON.stringify({ data: '', eos: true }));
      });
      const text = description('a page that says hello');
      const id = await startProject(stubbed, text);
      await readyToSend(stubbed);
      await composer(stubbed).press('Enter');
      const alerts = stubbed.getByRole('alert');
      await expect(alerts.filter({ hasText: 'The request failed: the agent’s machine stopped, so it ended without a new version.' })).toBeVisible({ timeout: 30_000 });
      await expect(alerts.filter({ hasText: 'couldn’t fetch ibl.ai’s skills' })).toHaveCount(0);
      const held = async () => {
        const { status, body } = await asUser(stubbed, 'GET', `/api/core/users/platform-metadata/?platform_key=${platformKey}`);
        return status === 200 ? (body.metadata[`base:project:${id}`] ?? null) : null;
      };
      await expect.poll(async () => (await held())?.request?.outcome, { timeout: 30_000 }).toBe('failed');
      expect((await held()).latestVersion).toBe(0);
      await stubbed.getByRole('button', { name: 'Try again' }).click();
      await expect.poll(() => sent.filter((frame) => String(frame.prompt).includes(text)).length).toBe(2);
    } finally {
      await stubbed.close();
    }
  });

  test('SEED-05 · a template’s first message is the template’s brief alone', async () => {
    await page.goto(`${appHost}/templates`);
    await page.locator('#main-content').getByRole('listitem').getByRole('button', { name: /^Blog\b/ }).click();
    await page.waitForURL(/\/projects\/\d+/, { timeout: 180_000 });
    await expect(composer(page)).toHaveValue(/^A blog\./, { timeout: 60_000 });
    await expect(attachments(page)).toHaveCount(0);
  });

  test('SEED-10 · Base serves no starter archive', async () => {
    const res = await page.request.get(`${root}/base-starter.zip`, { failOnStatusCode: false });
    expect(res.status()).toBe(404);
  });

  test('SEED-11 · a project started with the uploaded starter builds again and keeps its earlier change', async () => {
    test.setTimeout(BUILD_MS + 5 * 60_000);
    const me = await page.evaluate(() => JSON.parse(localStorage.getItem('userData') ?? '{}').user_nicename ?? '');
    // Projects are DM projects named after their description; a pre-007 one started with "E2E" and has a version.
    // Its owner's records say which have one; page back through the index until one turns up.
    const records = ((await asUser(page, 'GET', `/api/core/users/platform-metadata/?platform_key=${platformKey}`)).body?.metadata ?? {}) as Record<string, { latestVersion?: number }>;
    type Row = { id: number; name: string; owner_username: string; created_at: string };
    const rows: Row[] = [];
    for (let offset = 0; !rows.length; offset += 100) {
      const list = await asUser(page, 'GET', `/api/ai-mentor/orgs/${platformKey}/projects/?shared=true&ordering=-updated_at&limit=100&offset=${offset}`);
      const body = list.body as { results?: Row[]; next?: string | null };
      rows.push(
        ...(body.results ?? []).filter(
          (r) =>
            r.owner_username === me &&
            /^E2E \d+/.test(r.name) &&
            Date.parse(r.created_at) < Date.parse('2026-12-05T00:00:00Z') &&
            (records[`base:project:${r.id}`]?.latestVersion ?? 0) > 0,
        ),
      );
      if (!body.next) break;
    }
    test.skip(!rows.length, 'No project started with the uploaded starter is on this platform.');
    await page.goto(`${appHost}/projects/${rows[0].id}`);
    const pane = page.getByRole('region', { name: 'Preview' });
    const versions = pane.getByRole('button', { name: /^Versions \((\d+)\)$/ });
    await expect(versions).toBeVisible({ timeout: 60_000 });
    const n = Number(/\((\d+)\)/.exec((await versions.textContent()) ?? '')?.[1]);
    test.skip(!n, 'That project never got a version.');
    // This run's own line: asked again, a line already there changes nothing and makes no version.
    const line = `still here ${Date.now()}`;
    await composer(page).fill(`Add a line that says “${line}” to the home page.`);
    await composer(page).press('Enter');
    await versionReady(page, n + 1);
    await expect(page.getByText(`Version ${n + 1} is ready.`)).toBeAttached({ timeout: BUILD_MS });
    await keepsEarlierChanges(page, rows[0].id, n + 1, line);
  });
});
