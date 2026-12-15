/**
 * Projects (data-model.md Project; research.md R-D1, R-D3, R-D4): a shared platform Project
 * indexes each one, a chat session holds its requests, and its owner's per-user metadata holds
 * its details. The owner writes in one sequence, one write at a time across the browser's tabs, and
 * reads each write back at once and again a few seconds later.
 */
import { dmFetch, fieldError, PlatformError } from "./dm";
import { readUserMetadata, writeUserMetadataKey, type Metadata } from "../iblai/metadata-core";
import { nameFrom, projectKey, projectSlug, uniqueName } from "./names";
import type { RequestRecord } from "./request";

/** A hosting project Base deploys to (research.md R-C3). */
export type Hosted = { project: string; hostingPk: number; subdomain: string; siteUrl: string };
export type Published = Hosted & { version: number; at: string };

/** The index row: a platform Project. */
export type ProjectRow = {
  id: number;
  name: string;
  description: string;
  shared: boolean;
  owner_username: string;
  created_at: string;
  updated_at: string;
  mentors?: { unique_id: string }[];
};

/** The detail, under data-model.md's `base:project:<id>` in the owner's metadata. */
export type ProjectDetail = {
  sessionId: string;
  slug: string;
  preview: Hosted | null;
  published: Published | null;
  latestVersion: number;
  latestReadyVersion: number | null;
  request: RequestRecord | null;
};

const enc = encodeURIComponent;
const orgPath = (org: string) => `/api/ai-mentor/orgs/${enc(org)}`;

/** A new chat session with Base's agent; sub-agents are off because their work never streams. */
export async function createSession(org: string, me: string, agentId: string): Promise<string> {
  const body = await dmFetch<{ session_id: string }>(`${orgPath(org)}/users/${enc(me)}/sessions/`, {
    json: { mentor: agentId, capability_subagents: false },
  });
  return body.session_id;
}

/** A page of the platform's projects, most recently changed first, keeping Base's own; `owner` asks for one builder's. */
export async function listProjects(org: string, agentId: string, offset = 0, limit = 100, owner?: string) {
  const body = await dmFetch<{ count: number; next: string | null; results: ProjectRow[] }>(
    `${orgPath(org)}/projects/?shared=true&ordering=-updated_at&limit=${limit}&offset=${offset}${owner ? `&username=${enc(owner)}` : ""}`,
  );
  return {
    rows: body.results.filter((row) => row.mentors?.some((m) => m.unique_id === agentId)),
    count: body.count,
    // An empty page ends the list whatever it says comes next.
    more: !!body.next && body.results.length > 0,
  };
}

export const getProject = (org: string, id: number) => dmFetch<ProjectRow>(`${orgPath(org)}/projects/${id}/`);

/** Moves the project to the top of the platform's list: any write of its row stamps `updated_at` (PROJ-15). */
export const touchProject = (org: string, me: string, id: number) =>
  dmFetch<ProjectRow>(`${orgPath(org)}/users/${enc(me)}/projects/${id}/`, { method: "PATCH", json: {} });

/** The owner's records on `org`: project details and versions. Another admin reads them with `?username=`. */
export async function readRecords(org: string, owner: string, me: string): Promise<Metadata> {
  const records = await readUserMetadata(org, owner === me ? undefined : owner);
  if (owner === me) remember(org, records);
  return records;
}

/** JSON with sorted keys: the platform keeps an object's keys in its own order. */
const canonical = (value: unknown): string =>
  JSON.stringify(value, (_key, v) =>
    v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, (v as Metadata)[k]]))
      : v,
  );

/** How long after its write a record is read back: a write the platform merged with it has landed by then. */
export const RECHECK_MS = 3_000;
/** How many times an undone record is written again before its project names the failure. */
export const REWRITES = 3;

const at = (org: string, key: string) => `${org}\n${key}`;
// Per record: the values this tab has seen, its own last write, and failures its project's page has yet to name.
const seen = new Map<string, Set<string>>();
const latest = new Map<string, string>();
const lost = new Map<string, unknown>();
const watchers = new Set<() => void>();

/** Notes each value of the owner's `row` as seen by this tab, the last 50 of each record. */
function remember(org: string, row: Metadata | null | undefined) {
  for (const [key, value] of Object.entries(row ?? {})) {
    const values = seen.get(at(org, key)) ?? new Set<string>();
    seen.set(at(org, key), values.add(canonical(value)));
    if (values.size > 50) values.delete([...values][0]);
  }
}

/** Base's writes of the owner's records, one at a time across this browser's tabs; without Web Locks, the re-read alone keeps them. */
function inTurn<T>(org: string, write: () => Promise<T>): Promise<T> {
  const locks = typeof navigator === "undefined" ? undefined : navigator.locks;
  return locks ? locks.request(`base:records:${org}`, write) : write();
}

/** Writes one key of the signed-in user's metadata and fails unless the platform kept it. */
async function put(org: string, key: string, value: unknown) {
  const body = (await writeUserMetadataKey(org, key, value)) as { metadata?: Metadata } | null;
  if (canonical(body?.metadata?.[key]) !== canonical(value))
    throw new PlatformError(500, "server", `the platform did not keep ${key}`);
  remember(org, body?.metadata);
}

/** Writes one key of the signed-in user's metadata, fails unless the platform kept it, and reads it back again later. */
export async function saveRecord<T>(org: string, key: string, value: T): Promise<T> {
  const before = await inTurn(org, async () => {
    const before = new Set(seen.get(at(org, key)));
    await put(org, key, value);
    latest.set(at(org, key), canonical(value));
    return before;
  });
  void recheck(org, key, value, before);
  return value;
}

/**
 * Reads `key` back (spec 001 Edge Cases): a record gone, or back to a value this tab saw before writing it, was
 * undone by a write the platform merged with it, and is written again; any other value is a newer write's.
 */
async function recheck(org: string, key: string, value: unknown, before: Set<string>, tries = 0): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, RECHECK_MS));
  const mine = canonical(value);
  // A later write of the record reads itself back.
  if (latest.get(at(org, key)) !== mine) return;
  let problem: unknown = null;
  try {
    const row = await readUserMetadata(org);
    const stored = row[key];
    remember(org, row);
    if (canonical(stored) === mine || (stored !== undefined && !before.has(canonical(stored)))) return;
    if (tries < REWRITES)
      await inTurn(org, async () => {
        // Never over a later write of the record from this tab.
        if (latest.get(at(org, key)) === mine) await put(org, key, value);
      });
  } catch (error) {
    problem = error;
  }
  if (tries < REWRITES) return recheck(org, key, value, before, tries + 1);
  lost.set(at(org, key), problem ?? new PlatformError(409, "conflict", `the platform kept undoing ${key}`));
  for (const watcher of watchers) watcher();
}

/** Calls `onLost` with each record of project `id` still undone after every rewrite, now and as they come. */
export function watchLost(org: string, id: number, onLost: (problem: unknown) => void): () => void {
  const take = () => {
    for (const [record, problem] of lost)
      if (record === at(org, projectKey(id)) || record.startsWith(at(org, `base:version:${id}:`))) {
        lost.delete(record);
        onLost(problem);
      }
  };
  watchers.add(take);
  take();
  return () => void watchers.delete(take);
}

export const saveDetail = (org: string, id: number, detail: ProjectDetail) => saveRecord(org, projectKey(id), detail);

/** The detail of project `id` in `records`, or null for a project whose details were never written. */
export function detailOf(records: Metadata, id: number): ProjectDetail | null {
  const value = records[projectKey(id)];
  return value && typeof value === "object" ? (value as ProjectDetail) : null;
}

/** The owner's project names on `org` holding every word of `name`: the platform's search, every page. */
async function ownNamesLike(org: string, me: string, name: string): Promise<string[]> {
  const names: string[] = [];
  for (let offset = 0; ; offset += 100) {
    const page = await dmFetch<{ next: string | null; results: { name: string }[] }>(
      `${orgPath(org)}/users/${enc(me)}/projects/?search=${enc(name)}&limit=100&offset=${offset}`,
    );
    names.push(...page.results.map((row) => row.name));
    if (!page.next) return names;
  }
}

/**
 * Creates a project from its description: the session, then the index, then the detail.
 * A failure after the index leaves a project without details, which the list shows as half-made.
 * `named` is a template's own name, which its project takes instead of its brief's first words (TPL-07).
 */
export async function createProject(
  org: string,
  me: string,
  agentId: string,
  description: string,
  named?: string,
): Promise<{ row: ProjectRow; detail: ProjectDetail }> {
  const sessionId = await createSession(org, me, agentId);
  const base = named?.trim() || nameFrom(description);
  const taken: string[] = [];
  let row: ProjectRow | null = null;
  for (let attempt = 1; !row; attempt++) {
    const name = uniqueName(base, taken);
    try {
      row = await dmFetch<ProjectRow>(`${orgPath(org)}/users/${enc(me)}/projects/`, {
        json: { name, description, shared: true, mentors_to_add: [agentId] },
      });
    } catch (error) {
      // The owner already has this name: read their names and take the next free number.
      if (attempt >= 3 || !fieldError(error, "name")) throw error;
      taken.push(name, ...(await ownNamesLike(org, me, base)));
    }
  }
  const detail: ProjectDetail = {
    sessionId,
    slug: projectSlug(row.name, row.id),
    preview: null,
    published: null,
    latestVersion: 0,
    latestReadyVersion: null,
    request: null,
  };
  await saveDetail(org, row.id, detail);
  return { row, detail };
}
