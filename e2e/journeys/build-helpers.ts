import { inflateRawSync } from 'node:zlib';
import { expect, type Page, type WebSocketRoute } from '@playwright/test';
import { appHost, platformKey } from './helpers';

/** Base's pages on the test platform. */
export const platformHost = `${appHost}/platform/${platformKey}`;
/** The DM the app talks to; hosted iblai.app unless the run says otherwise (lib/iblai/config.ts). */
export const dmUrl = process.env.E2E_DM_URL || 'https://api.iblai.app/dm';
/** One live build, from Send to a ready preview: the agent's minutes plus hosting's (SC-001). */
export const BUILD_MS = 20 * 60_000;

/** A description no other run shares, so the project's name is this run's own. */
export const description = (what: string) => `E2E ${Date.now()}: ${what}`;

/** The SDK composer the builder sees (the SDK renders a second one while its canvas is open), and any file attached to it. */
export const composer = (page: Page) => page.locator('#chat-input-textarea').filter({ visible: true });
export const attachments = (page: Page) => page.locator('[data-testid="attachment-chip"]');

/** The first request waits in the composer with nothing attached (spec 007 SEED-01). */
export async function readyToSend(page: Page) {
  await expect(composer(page)).toHaveValue(/\S/, { timeout: 60_000 });
  await expect(attachments(page)).toHaveCount(0);
}

/** Waits for a live build's version `n`; one that didn't build, or a request or preparation that ended without it, fails at once in Base's words. */
export async function versionReady(page: Page, n: number) {
  const ready = page.getByRole('region', { name: 'Preview' }).getByText(`Version ${n}`, { exact: true });
  const failed = page
    .getByRole('alert')
    .filter({ hasText: new RegExp(`Version ${n} didn’t build|Version ${n} isn’t ready yet|The request failed|^The platform didn’t answer|^The platform is busy|^Couldn’t reach the platform`) })
    .or(page.getByText(/^(Stopped\b|The platform refused the request|The agent changed the app but couldn’t hand)/));
  await expect(ready.or(failed).first()).toBeVisible({ timeout: BUILD_MS });
  if (await failed.first().isVisible()) throw new Error(`Version ${n} isn’t ready: ${(await failed.first().textContent())?.trim()}`);
}

/** Starts a project from the platform page and returns its id; setting Base up may take a minute (BUILD-05), and a start Base refuses fails at once in its words. */
export async function startProject(page: Page, text: string): Promise<number> {
  await page.goto(platformHost);
  const box = page.getByLabel('What do you want to build?');
  await box.fill(text);
  await page.getByRole('button', { name: 'Start building' }).click();
  const opened = () => /\/projects\/\d+/.test(page.url());
  const refused = page.locator('form').filter({ has: box }).getByRole('alert');
  await expect.poll(async () => opened() || (await refused.count()) > 0, { timeout: 180_000 }).toBe(true);
  if (!opened()) throw new Error(`Start building failed: ${(await refused.first().textContent())?.trim()}`);
  return Number(/\/projects\/(\d+)/.exec(page.url())![1]);
}

/** A project's page. */
export const projectUrl = (id: number) => `${platformHost}/projects/${id}`;

/** The signed-in user's DM token, as the app keeps it. */
export const dmToken = (page: Page) => page.evaluate(() => localStorage.getItem('dm_token') ?? '');

/** A DM call as the page's signed-in user; returns the status and the parsed body. */
export async function asUser(page: Page, method: string, path: string, json?: unknown) {
  const token = await dmToken(page);
  const res = await page.request.fetch(`${dmUrl}${path}`, {
    method,
    headers: { Authorization: `Token ${token}`, 'Content-Type': 'application/json' },
    data: json === undefined ? undefined : JSON.stringify(json),
    failOnStatusCode: false,
  });
  return { status: res.status(), body: await res.json().catch(() => null) };
}

/** The platform's organization metadata, `apps.base` included; a rate-limited read is retried, never read as empty. */
export async function orgMetadata(page: Page): Promise<Record<string, unknown>> {
  let body: { metadata?: Record<string, unknown> } | null = null;
  await expect
    .poll(
      async () => {
        const res = await page.request.get(`${dmUrl}/api/core/orgs/${platformKey}/metadata/`, { failOnStatusCode: false });
        if (res.ok()) body = await res.json();
        return res.status();
      },
      { timeout: 120_000, intervals: [10_000] },
    )
    .toBe(200);
  expect(body!.metadata).toEqual(expect.any(Object));
  return body!.metadata!;
}

type Prompt = { prompt?: string; [key: string]: unknown };

/**
 * The project's chat socket, passed through to the platform except for the builder's requests,
 * which `answer` handles instead. Returns every request the page sent, in order.
 * Faked only where the platform cannot be steered into the state (BUILD-07, -08, -09, -18).
 */
export async function answerRequests(page: Page, answer: (ws: WebSocketRoute, sent: Prompt) => void): Promise<Prompt[]> {
  const sent: Prompt[] = [];
  await page.routeWebSocket(/\/ws\/langflow\/(\?|$)/, (ws) => {
    const server = ws.connectToServer();
    ws.onMessage((message) => {
      let frame: Prompt | null = null;
      try {
        frame = JSON.parse(String(message));
      } catch {
        // not a request: pass it on
      }
      if (frame && typeof frame.prompt === 'string') {
        sent.push(frame);
        answer(ws, frame);
      } else server.send(message);
    });
    server.onMessage((message) => ws.send(message));
  });
  return sent;
}

/** The stop socket, answered as the platform does once the agent's step ends. */
export async function answerStops(page: Page): Promise<void> {
  await page.routeWebSocket(/\/ws\/langflow-stop-generation\/(\?|$)/, (ws) => {
    ws.onMessage(() => {
      ws.send(JSON.stringify({ detail: 'Stopped' }));
    });
  });
}

/** A frame the SDK reads as the start of the agent's turn. */
export const turnStarts = (ws: WebSocketRoute) => ws.send(JSON.stringify({ generation_id: `e2e-${Date.now()}` }));

/** Version `n` of a project as Base stores it (data-model.md Version). */
export function version(n: number, preview: Record<string, unknown>) {
  return {
    n,
    at: new Date().toISOString(),
    summary: `Version ${n}: a page that says hello. I assumed one page and no sign-in.`,
    files: ['app/(app)/page.tsx'],
    otherFiles: false,
    artifactId: null as number | null,
    preview: { status: 'ready', deploymentId: null, error: null, detail: null, logTail: null, readyAt: null, tookMs: null, ...preview },
  };
}

export const SEEDED_SITE = 'https://e2e-seeded-preview.iblai.me';

/**
 * Serves project `id`'s records with `versions` in them, and a preview showing `ready`, on top of
 * what the platform holds: a project in the state a live build would leave, without one. The
 * page's writes are answered as the platform would and kept from it, so the seed never lands in
 * the project's real records.
 */
export async function seedVersions(page: Page, id: number, versions: ReturnType<typeof version>[], ready: number | null) {
  await page.route(/\/api\/core\/users\/platform-metadata\/\?/, async (route) => {
    if (route.request().method() === 'PATCH') return route.fulfill({ json: route.request().postDataJSON() });
    if (route.request().method() !== 'GET') return route.continue();
    const response = await route.fetch();
    const body = await response.json();
    const metadata = (body.metadata ?? {}) as Record<string, Record<string, unknown> | null>;
    const detail = metadata[`base:project:${id}`];
    if (detail) {
      for (const v of versions) metadata[`base:version:${id}:${v.n}`] = v;
      metadata[`base:project:${id}`] = {
        ...detail,
        preview: { project: `e2e-${id}-preview`, hostingPk: 0, subdomain: 'e2e-seeded-preview', siteUrl: SEEDED_SITE },
        latestVersion: versions.length,
        latestReadyVersion: ready,
        request: { startedAt: new Date(0).toISOString(), endedAt: new Date(0).toISOString(), outcome: 'finished', beatAt: null },
      };
    }
    await route.fulfill({ response, json: { ...body, metadata } });
  });
}

/** Below 768 px a project shows chat and preview one at a time; this shows `view`, and does nothing wider. */
export async function projectView(page: Page, view: 'Chat' | 'Preview') {
  if ((page.viewportSize()?.width ?? 1280) >= 768) return;
  await page.getByRole('tablist', { name: 'Chat and preview' }).getByRole('tab', { name: view }).click();
}

/** The preview pane shows version `n` in its frame. */
export async function showsVersion(page: Page, n: number, name: string | RegExp = /Preview of/) {
  await projectView(page, 'Preview');
  const pane = page.getByRole('region', { name: 'Preview' });
  await expect(pane.getByText(`Version ${n}`, { exact: true })).toBeVisible({ timeout: 30_000 });
  await expect(pane.locator('iframe').and(page.getByTitle(name))).toBeVisible();
}

/**
 * Sets or clears `apps.base.onboardingDone` in the signed-in user's platform metadata, keeping
 * every other key: PATCH replaces a top-level key, so `apps` is sent whole.
 */
export async function setOnboarded(page: Page, done: boolean) {
  const path = `/api/core/users/platform-metadata/?platform_key=${encodeURIComponent(platformKey)}`;
  const read = await asUser(page, 'GET', path);
  expect(read.status).toBe(200);
  const metadata = (read.body?.metadata ?? {}) as { apps?: Record<string, Record<string, unknown>> };
  const base = { ...metadata.apps?.base };
  if (done) base.onboardingDone = true;
  else for (const key of ['onboardingDone', 'role', 'companySize']) delete base[key];
  const write = await asUser(page, 'PATCH', path, { metadata: { apps: { ...metadata.apps, base } } });
  expect(write.status).toBeLessThan(300);
}

/** Unfolds every "Used N tools" record in the chat: the SDK folds a turn's tool calls, each with its command. */
export async function openToolCalls(page: Page) {
  const folded = page.getByRole('region', { name: 'Chat' }).getByRole('button', { name: /^Used \d+ tools?$/, expanded: false });
  for (let i = 0; i < 10 && (await folded.count()); i++) await folded.first().click();
}

/** How many of the project session's saved replies fetched ibl.ai's base skills; the SDK shows tool calls only for turns this tab streamed. */
export async function repliesThatFetched(page: Page): Promise<number> {
  const session = new URL(page.url()).searchParams.get('session');
  const res = await asUser(page, 'GET', `/api/ai-mentor/orgs/${platformKey}/users/${await usernameOf(page)}/sessions/${session}/`);
  expect(res.status).toBe(200);
  type Call = { name?: string; args?: { command?: unknown } };
  type Reply = { type?: string; additional_kwargs?: { __intermediate_messages__?: { data?: { tool_calls?: Call[] } }[] } };
  const fetched = (reply: Reply) =>
    (reply.additional_kwargs?.__intermediate_messages__ ?? []).some(({ data }) =>
      (data?.tool_calls ?? []).some((call) => call.name === 'execute' && String(call.args?.command ?? '').includes('github.com/iblai/base')),
    );
  return ((res.body?.results ?? []) as Reply[]).filter((reply) => reply.type === 'ai' && fetched(reply)).length;
}

/** Every file in a zip, by name: the hand-over writes stored or deflated entries. */
export function unzip(zip: Buffer): Map<string, Buffer> {
  const end = zip.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  const files = new Map<string, Buffer>();
  for (let i = 0, at = zip.readUInt32LE(end + 16); i < zip.readUInt16LE(end + 10); i++) {
    const [method, size, nameLength] = [zip.readUInt16LE(at + 10), zip.readUInt32LE(at + 20), zip.readUInt16LE(at + 28)];
    const local = zip.readUInt32LE(at + 42);
    const start = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28);
    const data = zip.subarray(start, start + size);
    files.set(zip.toString('utf8', at + 46, at + 46 + nameLength), method === 8 ? inflateRawSync(data) : data);
    at += 46 + nameLength + zip.readUInt16LE(at + 30) + zip.readUInt16LE(at + 32);
  }
  return files;
}

type VersionRecord = { files?: string[]; artifactId?: number | null };

/** A version's archive, read back as its owner the way Base does (lib/base/artifacts.ts). */
async function archiveOf(page: Page, record: VersionRecord | undefined): Promise<Map<string, Buffer>> {
  expect(record?.artifactId, 'the version has an archive').toEqual(expect.any(Number));
  const res = await asUser(page, 'GET', `/api/ai-mentor/orgs/${platformKey}/users/${await usernameOf(page)}/artifacts/${record!.artifactId}/`);
  expect(res.status).toBe(200);
  const body = res.body as { binary_content?: string | null; binary_url?: string | null };
  return unzip(body.binary_content ? Buffer.from(body.binary_content, 'base64') : await (await page.request.get(body.binary_url!)).body());
}

/**
 * Versions `n - 1` and `n` of project `id` each name their own archive, by a plain file name, and
 * `text`, which request `n` added, is in version `n`'s alone (BUILD-26).
 */
export async function ownArchives(page: Page, id: number, n: number, text: string) {
  const res = await asUser(page, 'GET', `/api/core/users/platform-metadata/?platform_key=${platformKey}`);
  expect(res.status).toBe(200);
  const metadata = (res.body?.metadata ?? {}) as Record<string, VersionRecord>;
  const [before, after] = [metadata[`base:version:${id}:${n - 1}`], metadata[`base:version:${id}:${n}`]];
  expect(after?.artifactId, 'a new request hands over a new archive').not.toBe(before?.artifactId);
  for (const record of [before, after]) {
    const artifact = await asUser(page, 'GET', `/api/ai-mentor/orgs/${platformKey}/users/${await usernameOf(page)}/artifacts/${record?.artifactId}/`);
    expect((artifact.body as { title?: string } | null)?.title).toMatch(/^app-\d{8}-\d{6}\.zip$/);
  }
  const holds = (files: Map<string, Buffer>) => [...files.values()].some((bytes) => bytes.toString('utf8').toLowerCase().includes(text.toLowerCase()));
  const [was, is] = await Promise.all([archiveOf(page, before), archiveOf(page, after)]);
  expect(holds(was), `version ${n - 1}’s archive is still its own`).toBe(false);
  expect(holds(is), `version ${n} holds “${text}”`).toBe(true);
}

/**
 * Version `n` of project `id` holds `text`, and every file an earlier version changed is as
 * version `n - 1` left it, unless request `n` changed it again (SEED-04, SEED-11): read from the
 * archives, since a version that signs in shows nothing in the frame (PREV-05).
 */
export async function keepsEarlierChanges(page: Page, id: number, n: number, text: string) {
  const res = await asUser(page, 'GET', `/api/core/users/platform-metadata/?platform_key=${platformKey}`);
  expect(res.status).toBe(200);
  const metadata = (res.body?.metadata ?? {}) as Record<string, VersionRecord>;
  const record = (k: number) => metadata[`base:version:${id}:${k}`];
  const [before, after] = await Promise.all([archiveOf(page, record(n - 1)), archiveOf(page, record(n))]);
  const again = new Set(record(n)?.files ?? []);
  const earlier = new Set(Array.from({ length: n - 1 }, (_, k) => record(k + 1)?.files ?? []).flat().filter((file) => !again.has(file)));
  expect(earlier.size, 'an earlier version changed files this one left alone').toBeGreaterThan(0);
  for (const file of earlier) {
    const was = before.get(file);
    expect(was ? after.get(file)?.equals(was) : !after.has(file), `${file} as version ${n - 1} left it`).toBe(true);
  }
  expect([...after.values()].some((bytes) => bytes.toString('utf8').toLowerCase().includes(text.toLowerCase())), `version ${n} holds “${text}”`).toBe(true);
}

/** The signed-in user's username, as the app keeps it. */
export const usernameOf = (page: Page) =>
  page.evaluate(() => {
    for (const key of ['userData', 'ibl_user_data']) {
      try {
        const name = JSON.parse(localStorage.getItem(key) ?? 'null')?.user_nicename;
        if (name) return String(name);
      } catch {
        // the next key
      }
    }
    return '';
  });

/** What `GET /api/billing/account/` answers: the platform's plan and balance, or a refusal. */
export type BillingAnswer = { plan_key: string; available_credits: string } | { status: number; detail: string };

/**
 * Answers the platform's billing read with `answer()`, the test platform having no credit account
 * of its own, and returns every read, so a journey sees the plan picker's refetch.
 */
export async function billingIs(page: Page, answer: () => BillingAnswer): Promise<string[]> {
  const reads: string[] = [];
  await page.route(/\/api\/billing\/account\/(\?|$)/, async (route) => {
    if (route.request().method() !== 'GET') return route.fallback();
    reads.push(route.request().url());
    const next = answer();
    if ('status' in next) return route.fulfill({ status: next.status, json: { detail: next.detail } });
    return route.fulfill({ json: { platform_key: platformKey, free_trial: false, has_payment_method: true, ...next } });
  });
  return reads;
}

/** Archive `id` as the platform holds it: an empty zip, enough for a deploy to be sent. */
export async function archiveIs(page: Page, id: number) {
  // Its end-of-central-directory record alone: the signature, then 18 zero bytes.
  const empty = Buffer.concat([Buffer.from([0x50, 0x4b, 0x05, 0x06]), Buffer.alloc(18)]).toString('base64');
  await page.route(new RegExp(`/artifacts/${id}/$`), (route) =>
    route.fulfill({ json: { id, is_binary: true, binary_content: empty, metadata: { binary_size: 22 } } }),
  );
}

/** Hosting refuses this page's deploys with `status` and `body`; returns the deploys sent. */
export async function deploysRefused(page: Page, status: number, body: Record<string, unknown> = {}): Promise<string[]> {
  const sent: string[] = [];
  await page.route(/\/providers\/vercel\/hosting\/deployment\/$/, (route) => {
    if (route.request().method() !== 'POST') return route.fallback();
    sent.push(route.request().url());
    return route.fulfill({ status, json: body });
  });
  return sent;
}

type PlatformRow = Record<string, unknown> & { key: string };

/** The platforms list, as the platform would answer for a user with `platforms` (START-03, START-04, CRED-16). */
export async function platformsAre(page: Page, platforms: { key: string; platform_name: string; is_admin: boolean }[]) {
  const me = await page.evaluate(() => JSON.parse(localStorage.getItem('userData') ?? '{}'));
  const rows = platforms.map((p) => ({ ...p, user_id: me.user_id, username: me.user_nicename, email: me.user_email, user_active: true, org: p.key, is_default: false }));
  await page.route(/\/api\/core\/users\/platforms\//, (route) => route.fulfill({ json: rows }));
  await page.evaluate((list) => localStorage.setItem('tenants', JSON.stringify(list)), rows);
}

/** The platforms list as the platform answers it, with the test platform's row changed by `change`. */
export async function platformRowIs(page: Page, change: (row: PlatformRow) => PlatformRow) {
  await page.route(/\/api\/core\/users\/platforms\/\?/, async (route) => {
    if (route.request().method() !== 'GET') return route.fallback();
    const response = await route.fetch();
    const rows = (await response.json()) as PlatformRow[];
    await route.fulfill({ response, json: rows.map((row) => (row.key === platformKey ? change(row) : row)) });
  });
}
