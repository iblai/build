"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useUsername } from "@iblai/iblai-js/web-utils";
import { useOrgSettings, type OrgSettings } from "@/lib/iblai/metadata";
import { resolveAppTenant } from "@/lib/iblai/tenant";
import { listSummaries, type Owner, type ProjectSummary } from "./list";
import type { PlatformSetup } from "./setup";

export type { Owner };

/** One tab's projects as far as they are loaded; `summaries` is null until its first page is. */
type Listed = { summaries: ProjectSummary[] | null; more: boolean; next: number; loading: boolean; loadingMore: boolean; error: unknown };
const NONE: Listed = { summaries: null, more: false, next: 0, loading: false, loadingMore: false, error: null };
/** How far the look for another builder's project goes: the platform's 500 newest. */
const HINT_READS = 5;

/**
 * The platform's Base projects of one tab, page by page, for Projects and Home alike (spec 006 R3, FIND-05).
 * `othersHint` asks, once Mine turns out empty, whether another builder has a project (FIND-03).
 */
export function useProjectList(owner: Owner = "mine", { othersHint = false }: { othersHint?: boolean } = {}) {
  const org = resolveAppTenant();
  const me = useUsername() ?? "";
  const { settings, isLoading: settingsLoading, loadError, refetch } = useOrgSettings<OrgSettings & PlatformSetup>();
  const agentId = settings.builderAgentId ?? "";
  const [lists, setLists] = useState<Record<Owner, Listed>>({ mine: NONE, shared: NONE });
  /** Whether another builder has a project among the platform's newest; null until asked, "asking" meanwhile. */
  const [others, setOthers] = useState<boolean | "asking" | null>(null);
  // An answer that comes after the platform, the user or Base's agent changed is dropped.
  const scope = `${org}\n${me}\n${agentId}`;
  const current = useRef(scope);
  const patch = useCallback((of: string, tab: Owner, change: Partial<Listed>) => {
    if (current.current === of) setLists((all) => ({ ...all, [tab]: { ...all[tab], ...change } }));
  }, []);

  const load = useCallback(
    async (tab: Owner) => {
      if (!org || !me) return;
      patch(scope, tab, { error: null, loading: true });
      try {
        const listed = agentId ? await listSummaries(org, me, agentId, tab) : { summaries: [], more: false, next: 0 };
        patch(scope, tab, { ...listed, loading: false });
      } catch (failure) {
        patch(scope, tab, { error: failure, loading: false });
      }
    },
    [org, me, agentId, scope, patch],
  );

  const loadMore = async () => {
    patch(scope, owner, { loadingMore: true, error: null });
    try {
      const listed = await listSummaries(org, me, agentId, owner, lists[owner].next);
      if (current.current === scope)
        setLists((all) => ({ ...all, [owner]: { ...all[owner], summaries: [...(all[owner].summaries ?? []), ...listed.summaries], more: listed.more, next: listed.next } }));
    } catch (failure) {
      patch(scope, owner, { error: failure });
    } finally {
      patch(scope, owner, { loadingMore: false });
    }
  };

  /** One look for a project of another builder's: the hint's own, never the Shared with me list. */
  const askOthers = useCallback(async () => {
    setOthers("asking");
    const found = agentId ? await listSummaries(org, me, agentId, "shared", 0, 1, Date.now(), HINT_READS).then((page) => page.summaries.length > 0, () => false) : false;
    if (current.current === scope) setOthers(found);
  }, [org, me, agentId, scope]);

  useEffect(() => {
    current.current = scope;
    setLists({ mine: NONE, shared: NONE });
    setOthers(null);
  }, [scope]);

  const shown = lists[owner];
  // One load at a time per tab: a retry is not started twice.
  const unloaded = shown.summaries === null && !shown.error && !shown.loading;
  const hintDue = othersHint && owner === "mine" && shown.summaries?.length === 0 && !shown.more;
  useEffect(() => {
    if (settingsLoading || loadError) return;
    if (unloaded) void load(owner);
    else if (hintDue && others === null) void askOthers();
  }, [settingsLoading, loadError, unloaded, hintDue, others, owner, load, askOthers]);

  return {
    /** The tab's projects, or null until its first page loads (and, with none of one's own, until the hint is in). */
    summaries: hintDue && typeof others !== "boolean" ? null : shown.summaries,
    othersExist: owner === "mine" && others === true,
    more: shown.more,
    loadingMore: shown.loadingMore,
    /** A failed read of the platform's settings, else of this tab's list (NAV-07). */
    error: loadError ?? shown.error,
    reload: () => void (loadError ? refetch() : load(owner)),
    loadMore,
  };
}
