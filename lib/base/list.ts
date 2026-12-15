/**
 * The platform's projects as Base lists them (FR-021; data-model.md States): each row with its
 * owner's records, read once per owner, its newest version and its state.
 */
import { detailOf, listProjects, readRecords, type ProjectDetail, type ProjectRow } from "./projects";
import { isRunning } from "./request";
import { versionsOf, type Version } from "./versions";

/** What the list says about a project, most pressing first. */
export type ProjectState = "building" | "preparing" | "failed" | "behind" | "live" | "ready" | "new" | "unfinished" | "unreadable";

export type ProjectSummary = {
  row: ProjectRow;
  /** Null for a project whose creation stopped before its details were written. */
  detail: ProjectDetail | null;
  latest: Version | null;
  state: ProjectState;
  /** Why the owner's records couldn't be read: state `unreadable` (PROJ-16). */
  problem?: unknown;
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

/** Whose projects a list holds: the builder's own, or those other builders started. */
export type Owner = "mine" | "shared";

/** The platform's rows one read asks for: a builder's own come picked by the platform, other builders' are picked out of everyone's. */
const READ: Record<Owner, number> = { mine: 20, shared: 100 };
/** The reads one page may take before it hands back what it has. */
const MAX_READS = 50;
/** After a first read that didn't fill the page, how many go out at once. */
const AHEAD = 4;

/**
 * One page of `owner`'s projects, most recently worked on first, each with its records. The platform lists one
 * builder's projects but never "everyone else's" or Base's alone, so this reads on until it has a page, the
 * platform's list ends or `maxReads` are spent (FIND-05): with `more` false, an empty page means the platform
 * holds none of the tab's projects.
 */
export async function listSummaries(org: string, me: string, agentId: string, owner: Owner = "mine", offset = 0, want = 20, now = Date.now(), maxReads = MAX_READS) {
  const rows: ProjectRow[] = [];
  let next = offset;
  let more = true;
  for (let reads = 0; more && rows.length < want && reads < maxReads; ) {
    // The first read usually fills the page; a tab whose projects are rare is then read a few pages at a time.
    const batch = reads === 0 ? 1 : Math.min(AHEAD, maxReads - reads);
    const from = next;
    const pages = await Promise.all(
      Array.from({ length: batch }, (_, i) => listProjects(org, agentId, from + i * READ[owner], READ[owner], owner === "mine" ? me : undefined)),
    );
    reads += batch;
    for (const page of pages) {
      // Past the list's end there is nothing to keep.
      if (!more) break;
      rows.push(...page.rows.filter((row) => (row.owner_username === me) === (owner === "mine")));
      next += READ[owner];
      more = page.more;
    }
  }
  const owners = [...new Set(rows.map((row) => row.owner_username))];
  // An owner whose records can't be read fails only their own rows (PROJ-16).
  const read = (name: string) => readRecords(org, name, me).then((records) => ({ records }), (problem: unknown) => ({ problem }));
  const records = new Map(await Promise.all(owners.map(async (name) => [name, await read(name)] as const)));
  const summaries: ProjectSummary[] = rows.map((row) => {
    const owned = records.get(row.owner_username)!;
    if ("problem" in owned) return { row, detail: null, latest: null, state: "unreadable", problem: owned.problem };
    const own = owned.records;
    const detail = detailOf(own, row.id);
    const versions = versionsOf(own, row.id);
    return { row, detail, latest: versions.at(-1) ?? null, state: stateOf(detail, versions, now) };
  });
  return { summaries, more, next };
}
