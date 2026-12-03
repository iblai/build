/**
 * Projects (data-model.md Project; research.md R-D1, R-D3, R-D4): a shared platform Project
 * indexes each one, a chat session holds its requests, and its owner's per-user metadata holds
 * its details. The owner writes in one sequence and reads each write back.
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

/** A page of the platform's projects, most recently changed first, keeping Base's own. */
export async function listProjects(org: string, agentId: string, offset = 0, limit = 100) {
  const body = await dmFetch<{ count: number; next: string | null; results: ProjectRow[] }>(
    `${orgPath(org)}/projects/?shared=true&ordering=-updated_at&limit=${limit}&offset=${offset}`,
  );
  return {
    rows: body.results.filter((row) => row.mentors?.some((m) => m.unique_id === agentId)),
    count: body.count,
    more: !!body.next,
  };
}

export const getProject = (org: string, id: number) => dmFetch<ProjectRow>(`${orgPath(org)}/projects/${id}/`);

/** The owner's records on `org`: project details and versions. Another admin reads them with `?username=`. */
export const readRecords = (org: string, owner: string, me: string) =>
  readUserMetadata(org, owner === me ? undefined : owner);

/** JSON with sorted keys: the platform keeps an object's keys in its own order. */
const canonical = (value: unknown): string =>
  JSON.stringify(value, (_key, v) =>
    v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, (v as Metadata)[k]]))
      : v,
  );

/** Writes one key of the signed-in user's metadata and fails unless the platform kept it. */
export async function saveRecord<T>(org: string, key: string, value: T): Promise<T> {
  const body = (await writeUserMetadataKey(org, key, value)) as { metadata?: Metadata } | null;
  if (canonical(body?.metadata?.[key]) !== canonical(value))
    throw new PlatformError(500, "server", `the platform did not keep ${key}`);
  return value;
}

export const saveDetail = (org: string, id: number, detail: ProjectDetail) => saveRecord(org, projectKey(id), detail);

/** The detail of project `id` in `records`, or null for a project whose details were never written. */
export function detailOf(records: Metadata, id: number): ProjectDetail | null {
  const value = records[projectKey(id)];
  return value && typeof value === "object" ? (value as ProjectDetail) : null;
}

/**
 * Creates a project from its description: the session, then the index, then the detail.
 * A failure after the index leaves a project without details, which the list shows as half-made.
 */
export async function createProject(
  org: string,
  me: string,
  agentId: string,
  description: string,
  taken: string[],
): Promise<{ row: ProjectRow; detail: ProjectDetail }> {
  const sessionId = await createSession(org, me, agentId);
  const names = [...taken];
  let row: ProjectRow | null = null;
  for (let attempt = 1; !row; attempt++) {
    const name = uniqueName(nameFrom(description), names);
    try {
      row = await dmFetch<ProjectRow>(`${orgPath(org)}/users/${enc(me)}/projects/`, {
        json: { name, description, shared: true, mentors_to_add: [agentId] },
      });
    } catch (error) {
      // Another tab took the name since the list loaded.
      if (attempt >= 3 || !fieldError(error, "name")) throw error;
      names.push(name);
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
