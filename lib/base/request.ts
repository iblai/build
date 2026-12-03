/**
 * A request's clock and its end (research.md R-B5; FR-007, FR-008, FR-030): Base's own
 * 15-minute stop, the stale rule of data-model.md States, and asking before leaving.
 */
import { useEffect } from "react";

/** Base stops a request after this much agent time (FR-030). */
export const LIMIT_MS = 15 * 60 * 1000;
/** A request with no end this long after it started ended when its page closed (data-model.md States). */
export const STALE_MS = 25 * 60 * 1000;
/** The tab running a request marks it this often, so another tab or a reload knows it still runs. */
export const BEAT_MS = 30 * 1000;
const BEAT_STALE_MS = 75 * 1000;

export type Outcome = "finished" | "stopped" | "stopped-at-limit" | "failed" | "refused-for-credits";

/** data-model.md `Project.request`; `beatAt` is the running tab's last mark. */
export type RequestRecord = { startedAt: string; endedAt?: string | null; outcome?: Outcome | null; beatAt?: string | null };

/** Whether the project's last request still runs, as the platform holds it. */
export function isRunning(request: RequestRecord | null | undefined, now = Date.now()): boolean {
  if (!request?.startedAt || request.endedAt) return false;
  if (request.beatAt && now - Date.parse(request.beatAt) > BEAT_STALE_MS) return false;
  return now - Date.parse(request.startedAt) < STALE_MS;
}

/** Agent time so far, in milliseconds. */
export const elapsed = (startedAt: string, now = Date.now()) => Math.max(0, now - Date.parse(startedAt));

/** `m:ss`, or `h:mm:ss` from an hour. */
export function clock(ms: number): string {
  const s = Math.floor(ms / 1000);
  const pad = (n: number) => String(n).padStart(2, "0");
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h ? `${h}:${pad(m)}:${pad(s % 60)}` : `${m}:${pad(s % 60)}`;
}

let question: string | null = null;

/** True when nothing guards the page, or the builder agrees to leave it. */
export function confirmLeave(): boolean {
  return !question || window.confirm(question);
}

/** A click that would take the page elsewhere: a same-tab link, or a row of the sidebar's navigation. */
function leaves(event: MouseEvent): boolean {
  const el = (event.target as Element | null)?.closest?.("a[href], nav button");
  if (!el) return false;
  if (el.tagName !== "A") return true;
  const link = el as HTMLAnchorElement;
  if (link.target === "_blank" || event.ctrlKey || event.metaKey || event.shiftKey) return false;
  const to = new URL(link.href, location.href);
  return to.origin !== location.origin || to.pathname !== location.pathname;
}

/** Asks `ask` before the page closes or the builder follows a way out of it; returns the undo. */
export function guardLeaving(ask: string): () => void {
  question = ask;
  const onUnload = (event: BeforeUnloadEvent) => {
    event.preventDefault();
    event.returnValue = "";
  };
  const onClick = (event: MouseEvent) => {
    if (leaves(event) && !confirmLeave()) {
      event.preventDefault();
      event.stopPropagation();
    }
  };
  window.addEventListener("beforeunload", onUnload);
  document.addEventListener("click", onClick, true);
  return () => {
    question = null;
    window.removeEventListener("beforeunload", onUnload);
    document.removeEventListener("click", onClick, true);
  };
}

/** The guard while `active`: the agent works or a typed request is unsent (BUILD-11). */
export function useLeaveGuard(active: boolean, ask: string) {
  useEffect(() => (active ? guardLeaving(ask) : undefined), [active, ask]);
}
