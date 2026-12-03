/**
 * The platform's projects as Base lists them (FR-021; data-model.md States): each row with its
 * owner's records, read once per owner, its newest version and its state.
 */
import { detailOf, listProjects, readRecords, type ProjectDetail, type ProjectRow } from "./projects";
import { isRunning } from "./request";
import { versionsOf, type Version } from "./versions";

/** What the list says about a project, most pressing first. */
export type ProjectState = "building" | "preparing" | "failed" | "behind" | "live" | "ready" | "new" | "unfinished";

export type ProjectSummary = {
  row: ProjectRow;
  /** Null for a project whose creation stopped before its details were written. */
  detail: ProjectDetail | null;
  latest: Version | null;
  state: ProjectState;
};

/** A project's state by data-model.md States: a request at work, then its newest version, then publishing. */
export function stateOf(detail: ProjectDetail | null, versions: Version[], now = Date.now()): ProjectState {
  if (!detail) return "unfinished";
  if (isRunning(detail.request, now)) return "building";
  const newest = versions.at(-1);
  if (newest?.preview.status === "preparing") return "preparing";
  if (newest?.preview.status === "failed") return "failed";
  if (detail.published) return detail.latestReadyVersion !== null && detail.published.version < detail.latestReadyVersion ? "behind" : "live";
  return detail.latestReadyVersion !== null ? "ready" : "new";
}

/** One page of the platform's projects, most recently worked on first, each with its records. */
export async function listSummaries(org: string, me: string, agentId: string, offset = 0, limit = 20, now = Date.now()) {
  const page = await listProjects(org, agentId, offset, limit);
  const owners = [...new Set(page.rows.map((row) => row.owner_username))];
  const records = new Map(await Promise.all(owners.map(async (owner) => [owner, await readRecords(org, owner, me)] as const)));
  const summaries: ProjectSummary[] = page.rows.map((row) => {
    const own = records.get(row.owner_username) ?? {};
    const detail = detailOf(own, row.id);
    const versions = versionsOf(own, row.id);
    return { row, detail, latest: versions.at(-1) ?? null, state: stateOf(detail, versions, now) };
  });
  return { summaries, count: page.count, more: page.more, next: offset + limit };
}
