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

/** The SDK composer the builder sees (the SDK renders a second one while its canvas is open), and Base's starter attached to it. */
export const composer = (page: Page) => page.locator('#chat-input-textarea').filter({ visible: true });
export const starterChip = (page: Page) => page.locator('[data-testid="attachment-chip"][title="base-starter.zip.b64.txt"]');

/** Starts a project from the platform page and returns its id; setting Base up may take a minute (BUILD-05). */
export async function startProject(page: Page, text: string): Promise<number> {
  await page.goto(platformHost);
  await page.getByLabel('What do you want to build?').fill(text);
  await page.getByRole('button', { name: 'Start building' }).click();
  await page.waitForURL(/\/projects\/\d+/, { timeout: 180_000 });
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
    artifactId: null,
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

/** The preview pane shows version `n` in its frame. */
export async function showsVersion(page: Page, n: number, name: string | RegExp = /Preview of/) {
  const pane = page.getByRole('region', { name: 'Preview' });
  await expect(pane.getByText(`Version ${n}`, { exact: true })).toBeVisible({ timeout: 30_000 });
  await expect(pane.locator('iframe').and(page.getByTitle(name))).toBeVisible();
}
