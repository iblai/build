"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSelector } from "react-redux";
import { useTranslations } from "next-intl";
import {
  RemoteEvents,
  chatInputSliceSelectors,
  eventBus,
  selectActiveChatMessages,
  selectCurrentStreamingMessage,
  selectStatus,
} from "@iblai/iblai-js/web-utils";
import { useGetAccountBillingInfoQuery } from "@iblai/iblai-js/data-layer";
import { PageHeader } from "@/components/page-header";
import { useDocumentTitle } from "@/lib/use-document-title";
import { useErrorText } from "@/components/platform/use-error-text";
import { platformHome } from "@/lib/iblai/platform-switch";
import { usePlatformSwitchHold } from "@/lib/iblai/platform-switch-hold";
import { cn } from "@/lib/utils";
import { readArchive } from "@/lib/base/artifacts";
import { pagesOf } from "@/lib/base/pages";
import { preparePreview } from "@/lib/base/pipeline";
import { publishVersion, takeDownPublished } from "@/lib/base/publish";
import { CONTINUE_REQUEST, HAND_OVER_REQUEST, fixRequest } from "@/lib/base/prompts";
import { savedReply, type SavedReply } from "@/lib/base/history";
import { detailOf, readRecords, saveDetail, touchProject, watchLost, type ProjectDetail, type ProjectRow } from "@/lib/base/projects";
import { BEAT_MS, LIMIT_MS, elapsed, isRunning, useLeaveGuard, type Outcome } from "@/lib/base/request";
import { changeOf, heldArchive, preparing, readTurn, saveVersion, unhanded, versionsOf, type Change, type Version } from "@/lib/base/versions";
import { ChatPane } from "./chat-pane";
import { PreviewPane } from "./preview-pane";
import { PublishBar } from "./publish-bar";
import { StatusBar, type Notice } from "./status-bar";

type Stop = "stopped" | "stopped-at-limit";

/** A request into the project's chat, shown there as the builder's. */
const send = (content: string) => eventBus.emit(RemoteEvents.sendChatMessage, { content, visible: true });

/**
 * A project at work (FR-002–FR-008, FR-030): the SDK chat's turns become Base's requests and
 * versions, each version goes to the preview, and only the owner writes (data-model.md).
 */
export function Workspace({
  org,
  me,
  agentId,
  row,
  detail: initialDetail,
  versions: initialVersions,
}: {
  org: string;
  me: string;
  agentId: string;
  row: ProjectRow;
  detail: ProjectDetail;
  versions: Version[];
}) {
  const t = useTranslations("Project");
  const preview = useTranslations("Preview");
  const errorText = useErrorText();
  const owner = row.owner_username === me;

  const [detail, setDetail] = useState(initialDetail);
  const detailRef = useRef(initialDetail);
  const [versions, setVersions] = useState(initialVersions);
  const versionsRef = useRef(versions);
  versionsRef.current = versions;
  const [notice, setNotice] = useState<Notice | null>(null);
  // A version whose preparation a passing platform failure stopped, in Base's words (PREV-06).
  const [stalled, setStalled] = useState<{ n: number; text: string } | null>(null);
  const [stopping, setStopping] = useState(false);
  const [view, setView] = useState<"chat" | "preview">("chat");
  // The version a publish is putting live, and how the last one failed (US2).
  const [publishing, setPublishing] = useState<number | null>(null);
  const [publishError, setPublishError] = useState<unknown>(null);

  // Every write of the detail goes in order, each with the latest local copy (R-D4: one writer).
  const writes = useRef<Promise<unknown>>(Promise.resolve());
  const update = useCallback(
    (change: (d: ProjectDetail) => ProjectDetail) => {
      const next = change(detailRef.current);
      detailRef.current = next;
      setDetail(next);
      const write = writes.current.then(() => saveDetail(org, row.id, next));
      writes.current = write.catch(() => undefined);
      return write;
    },
    [org, row.id],
  );

  const status = useSelector(selectStatus);
  const streamed = useSelector(selectCurrentStreamingMessage);
  const messages = useSelector(selectActiveChatMessages);
  const typed = useSelector(chatInputSliceSelectors.selectTextareaInput);
  const latest = useRef({ status, streamed, messages });
  latest.current = { status, streamed, messages };
  const active = status === "pending" || status === "streaming";
  const billing = useGetAccountBillingInfoQuery({ platform_key: org });

  const stopReason = useRef<Stop | null>(null);
  // The chat's last reply when a request started: still that one at its end, nothing new came (BUILD-27).
  const startedWith = useRef(streamed);
  const refused = useRef(false);
  // The request Base asked the agent to hand over, until a version holds it or the builder asks something else (BUILD-30).
  const handingOver = useRef<Change | null>(null);
  // The request's touch of the project's row, which moves it to the top of the list (PROJ-15): the failure, if any.
  const touched = useRef<Promise<unknown>>(Promise.resolve(null));

  const prepare = useCallback(
    async (version: Version) => {
      setVersions((vs) => vs.map((v) => (v.n === version.n ? version : v)));
      setStalled((s) => (s?.n === version.n ? null : s));
      try {
        const done = await preparePreview({ org, owner: me, id: row.id, version, detail: () => detailRef.current, update });
        setVersions((vs) => vs.map((v) => (v.n === done.n ? done : v)));
      } catch (error) {
        setStalled({ n: version.n, text: errorText(error) });
      }
    },
    [org, me, row.id, update, errorText],
  );

  const started = useCallback(() => {
    stopReason.current = null;
    refused.current = false;
    startedWith.current = latest.current.streamed;
    setNotice(null);
    const at = new Date().toISOString();
    void update((d) => ({ ...d, request: { startedAt: at, endedAt: null, outcome: null, beatAt: at } })).catch(
      (error) => setNotice({ kind: "error", text: errorText(error) }),
    );
    touched.current = touchProject(org, me, row.id).then(() => null, (error: unknown) => error);
  }, [org, me, row.id, update, errorText]);

  const ended = useCallback(async () => {
    const { status: last, streamed: turnMessage, messages: chat } = latest.current;
    let outcome: Outcome = refused.current
      ? "refused-for-credits"
      : (stopReason.current ?? (last === "error" ? "failed" : "finished"));
    stopReason.current = null;
    refused.current = false;
    setStopping(false);
    // The SDK chat can go back to idle by itself, its last reply still the earlier request's (BUILD-27).
    const fresh = turnMessage !== startedWith.current;
    let reply: SavedReply = fresh ? { content: turnMessage?.content ?? "", calls: turnMessage?.toolCalls ?? [] } : { content: "", calls: [] };
    // Base's hand-over request carries the request it hands over; any other request drops it (BUILD-30).
    const asked = [...chat].reverse().find((m) => m.role === "user")?.content;
    const carried = asked === HAND_OVER_REQUEST ? handingOver.current : null;
    handingOver.current = carried;
    // The chat errored, or the app changed with no hand-over in the reply: the platform's saved reply decides (BUILD-20, BUILD-29).
    const since = detailRef.current.request?.startedAt;
    let saved: SavedReply | null = null;
    if (since && (outcome === "failed" || (outcome === "finished" && unhanded(readTurn(reply.calls), carried)))) {
      saved = await savedReply(org, me, detailRef.current.sessionId, since).catch(() => null);
      const archive = saved && readTurn(saved.calls).archive;
      if (saved && archive && !heldArchive(archive, versionsRef.current)) {
        outcome = "finished";
        reply = saved;
      }
    }
    const endedAt = new Date().toISOString();

    let version: Version | null = null;
    let handOver = false;
    let next: Notice | null = outcome === "finished" ? null : { kind: outcome };
    if (outcome === "finished") {
      const turn = readTurn(reply.calls);
      const archive = turn.archive;
      if (heldArchive(archive, versionsRef.current)) {
        // A version holds it already: the reply is an earlier request's (BUILD-27).
      } else if (archive) {
        const shared = "artifactId" in archive;
        handingOver.current = null;
        version = {
          n: detailRef.current.latestVersion + 1,
          at: endedAt,
          ...changeOf(turn, reply.content, carried),
          artifactId: shared ? archive.artifactId : null,
          preview: shared
            ? preparing()
            : { ...preparing(), status: "failed", error: archive.problem === "tooLarge" ? "tooLarge" : "missing", detail: archive.detail },
        };
      } else if (turn.machineDown) {
        // The platform's machine crashed under the agent, the fetch with it (spec 007 Edge Cases).
        outcome = "failed";
        next = { kind: "machineDown" };
      } else if (turn.fetchFailed) {
        // Without ibl.ai's skills the agent builds nothing (spec 007 Edge Cases).
        outcome = "failed";
        next = { kind: "noSkills" };
      } else if (unhanded(turn, carried)) {
        // A saved reply means the agent's files are kept: Base asks for the hand-over itself, once (BUILD-30, BUILD-31).
        handOver = saved !== null && !carried;
        if (handOver) handingOver.current = changeOf(turn, reply.content, null);
        else next = { kind: "noArchive" };
      }
    }
    try {
      if (version) {
        await saveVersion(org, row.id, version);
        const added = version;
        setVersions((vs) => [...vs, added]);
      }
      await update((d) => ({
        ...d,
        latestVersion: version ? version.n : d.latestVersion,
        request: { startedAt: d.request?.startedAt ?? endedAt, endedAt, outcome, beatAt: null },
      }));
    } catch (error) {
      next = { kind: "error", text: errorText(error) };
    }
    const untouched = await touched.current;
    if (untouched && !next) next = { kind: "error", text: t("notMoved", { reason: errorText(untouched) }) };
    setNotice(next);
    void billing.refetch();
    if (version?.preview.status === "preparing") void prepare(version);
    // Once this request's end is written, and only into an idle chat.
    const busy = latest.current.status === "pending" || latest.current.status === "streaming";
    if (handOver && !next && !busy) send(HAND_OVER_REQUEST);
  }, [org, me, row.id, update, prepare, errorText, billing, t]);

  // The chat's turns, as Base's requests: a start, then one end (owner only).
  const wasActive = useRef(active);
  useEffect(() => {
    if (owner && active && !wasActive.current) started();
    if (owner && !active && wasActive.current) void ended();
    wasActive.current = active;
  }, [owner, active, started, ended]);

  // On arrival: a version left preparing runs again; a request no live tab marks ended with its page.
  useEffect(() => {
    if (!owner) return;
    for (const v of initialVersions) if (v.preview.status === "preparing") void prepare(v);
    const request = initialDetail.request;
    if (request && !request.endedAt) {
      if (isRunning(request)) setNotice({ kind: "otherTab" });
      else void update((d) => ({ ...d, request: d.request && { ...d.request, endedAt: new Date().toISOString(), outcome: "stopped" } }));
    }
    // Once, for what the platform held when the page opened.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Another tab's request: follow the platform's record until that tab ends it or stops marking it.
  useEffect(() => {
    if (notice?.kind !== "otherTab") return;
    const follow = setInterval(() => {
      readRecords(org, row.owner_username, me)
        .then((records) => {
          const fresh = detailOf(records, row.id);
          if (!fresh) return;
          if (fresh.request?.endedAt) {
            detailRef.current = fresh;
            setDetail(fresh);
            setVersions(versionsOf(records, row.id));
            setNotice(null);
          } else if (!isRunning(fresh.request)) {
            detailRef.current = fresh;
            void update((d) => ({ ...d, request: d.request && { ...d.request, endedAt: new Date().toISOString(), outcome: "stopped" } }));
            setNotice(null);
          }
        })
        .catch(() => undefined);
    }, BEAT_MS);
    return () => clearInterval(follow);
  }, [notice?.kind, org, row.owner_username, row.id, me, update]);

  // A change the platform kept undoing, after every rewrite (PROJ-18).
  useEffect(
    () => watchLost(org, row.id, (problem) => setNotice({ kind: "error", text: t("notKept", { reason: errorText(problem) }) })),
    [org, row.id, t, errorText],
  );

  // The clock, the mark another tab reads, and the 15-minute stop (FR-030).
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!owner || !active) return;
    const tick = setInterval(() => setNow(Date.now()), 1000);
    const beat = setInterval(() => {
      void update((d) => (d.request && !d.request.endedAt ? { ...d, request: { ...d.request, beatAt: new Date().toISOString() } } : d));
    }, BEAT_MS);
    return () => {
      clearInterval(tick);
      clearInterval(beat);
    };
  }, [owner, active, update]);
  const startedAt = detail.request && !detail.request.endedAt ? detail.request.startedAt : null;
  const spent = active && startedAt ? elapsed(startedAt, now) : 0;

  // A stop is read between the agent's steps; one sent while the turn is still pending wedges the SDK chat.
  const stop = useCallback((reason: Stop) => {
    if (latest.current.status !== "streaming" || stopReason.current) return;
    stopReason.current = reason;
    setStopping(true);
    eventBus.emit(RemoteEvents.stopChatGenerating);
  }, []);
  useEffect(() => {
    if (spent >= LIMIT_MS) stop("stopped-at-limit");
  }, [spent, stop]);

  const retry = () => {
    const last = [...latest.current.messages].reverse().find((m) => m.role === "user");
    if (last?.content) send(last.content);
  };

  // One publish at a time from this tab; a second tab's in flight is refused by hosting (PUB-07).
  const publish = async (subdomain: string) => {
    const version = versions.find((v) => v.n === detailRef.current.latestReadyVersion);
    if (!version || publishing !== null) return;
    setPublishing(version.n);
    setPublishError(null);
    try {
      await publishVersion({ org, owner: me, version, subdomain, detail: () => detailRef.current, update });
    } catch (error) {
      setPublishError(error);
    } finally {
      setPublishing(null);
    }
  };
  const readPages = useCallback(async (artifactId: number) => pagesOf(await readArchive(org, row.owner_username, artifactId)), [org, row.owner_username]);
  const takeDown = async () => {
    await takeDownPublished({ org, owner: me, detail: () => detailRef.current, update });
    setPublishError(null);
  };

  useDocumentTitle(`${row.name} · Base`);
  const holding = owner && (active || !!typed?.trim() || publishing !== null);
  useLeaveGuard(holding, t("leave"));
  // Another tab's switch waits while this page holds work; refused writes still show here (FR-014).
  const held = usePlatformSwitchHold(holding);
  const switchedTo = held ? { name: held.name, go: () => window.location.assign(platformHome(held.key)) } : null;
  const firstRequest = owner && !detail.request && versions.length === 0 ? row.description : null;
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <PageHeader title={row.name} description={owner ? undefined : t("readOnly", { owner: row.owner_username })} />
      <div role="tablist" aria-label={t("views")} className="flex shrink-0 gap-1 border-b border-[var(--border-color,#e5e7eb)] bg-white/75 px-4 py-1.5 backdrop-blur-md md:hidden">
        {(["chat", "preview"] as const).map((name) => (
          <button
            key={name}
            type="button"
            role="tab"
            id={`tab-${name}`}
            aria-selected={view === name}
            aria-controls={`panel-${name}`}
            onClick={() => setView(name)}
            className={cn(
              "min-h-10 flex-1 rounded-md px-3 text-sm",
              view === name ? "bg-gray-100 font-medium text-gray-900" : "text-gray-600",
            )}
          >
            {t(name)}
          </button>
        ))}
      </div>
      <div className="flex min-h-0 flex-1 md:grid md:grid-cols-[minmax(320px,2fr)_3fr]">
        <section
          id="panel-chat"
          aria-label={t("chat")}
          className={cn("flex min-h-0 min-w-0 flex-1 flex-col bg-white md:border-r md:border-[var(--border-color,#e5e7eb)]", view !== "chat" && "max-md:hidden")}
        >
          <StatusBar
            first={!!firstRequest}
            working={owner && active}
            spent={spent}
            balance={billing.data?.available_credits ?? null}
            stopping={stopping}
            canStop={status === "streaming"}
            notice={notice}
            switchedTo={switchedTo}
            onStop={() => stop("stopped")}
            onContinue={() => send(CONTINUE_REQUEST)}
            onRetry={retry}
          />
          <ChatPane
            org={org}
            me={me}
            agentId={agentId}
            sessionId={detail.sessionId}
            owner={owner}
            firstRequest={firstRequest}
            on402={() => {
              refused.current = true;
            }}
          />
        </section>
        <section id="panel-preview" tabIndex={-1} aria-label={t("preview")} className={cn("flex min-h-0 min-w-0 flex-1 flex-col", view !== "preview" && "max-md:hidden")}>
          <PreviewPane
            name={row.name}
            preview={detail.preview}
            versions={versions}
            latestReadyVersion={detail.latestReadyVersion}
            owner={owner}
            onFix={(v) => {
              // The platform's own words often name the cause the log's last lines miss.
              const reason = [preview(`reasons.${v.preview.error ?? "build"}`), v.preview.detail].filter(Boolean).join(": ");
              send(fixRequest(v.n, reason, v.preview.logTail ?? ""));
            }}
            onRetry={(v) => void prepare({ ...v, preview: preparing() })}
            stalled={stalled}
            readPages={readPages}
            publish={
              <PublishBar
                name={row.name}
                preview={detail.preview}
                published={detail.published}
                latestReadyVersion={detail.latestReadyVersion}
                owner={owner}
                publishing={publishing}
                error={publishError}
                onPublish={(subdomain) => void publish(subdomain)}
                onTakeDown={takeDown}
              />
            }
          />
        </section>
      </div>
    </div>
  );
}
