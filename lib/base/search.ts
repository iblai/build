/**
 * Project search (research R4): the platform's own search over projects' names and descriptions,
 * kept to Base's projects.
 */
import { dmFetch } from "./dm";
import type { ProjectRow } from "./projects";

export const SEARCH_PAUSE_MS = 300;

/** How many matches the search shows. */
export const SEARCH_SHOWN = 20;

/**
 * Base's projects on `org` whose name or description holds `query`, most recently changed first: the first
 * `shown` of them, and whether more match (FIND-06).
 */
export async function searchProjects(org: string, agentId: string, query: string, shown = SEARCH_SHOWN): Promise<{ rows: ProjectRow[]; more: boolean }> {
  const params = new URLSearchParams({ shared: "true", search: query, ordering: "-updated_at", limit: "100" });
  const body = await dmFetch<{ next?: string | null; results: ProjectRow[] }>(`/api/ai-mentor/orgs/${encodeURIComponent(org)}/projects/?${params}`);
  const rows = body.results.filter((row) => row.mentors?.some((m) => m.unique_id === agentId));
  return { rows: rows.slice(0, shown), more: rows.length > shown || !!body.next };
}

/**
 * Hands out tickets so only the latest of overlapping requests is shown: `isLatest(ticket)` is
 * false once a newer one was taken.
 */
export function latestOnly() {
  let current = 0;
  return { take: () => ++current, isLatest: (ticket: number) => ticket === current };
}
