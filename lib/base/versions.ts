/**
 * Versions (data-model.md Version; research.md R-B4; FR-004): what one finished request did to
 * the app, read from its tool calls, and one metadata key per version in the owner's record.
 */
import type { Metadata } from "../iblai/metadata-core";
import { versionKey } from "./names";
import { saveRecord } from "./projects";

/** Why a preview failed; the UI words each one. */
export type PreviewProblem = "build" | "push" | "timeout" | "canceled" | "tooLarge" | "missing" | "unreadable" | "refused";

export type VersionPreview = {
  status: "preparing" | "ready" | "failed";
  deploymentId: string | null;
  error: PreviewProblem | null;
  /** The platform's own words for the failure, when it gave any. */
  detail: string | null;
  logTail: string | null;
  readyAt: string | null;
  /** `ready_at - created_at` of the deploy (research.md R-C6). */
  tookMs: number | null;
};

export type Version = {
  n: number;
  at: string;
  summary: string;
  files: string[];
  otherFiles: boolean;
  artifactId: number | null;
  preview: VersionPreview;
};

export const SUMMARY_MAX = 1000;

/** The agent's Markdown as plain text: links, headings, bold, italics and code marks lose their syntax. */
const plain = (text: string) =>
  text
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/(\*\*|`)(\S(?:[^\n]*?\S)?)\1/g, "$2")
    .replace(/(^|[\s(])\*(\S(?:[^*\n]*?\S)?)\*(?=[\s.,;:!?)]|$)/gm, "$1$2");

/** data-model.md `Version.summary`: plain text, cut to 1,000 characters on a whole character. */
export const cutSummary = (text: string) => Array.from(plain(text).trim()).slice(0, SUMMARY_MAX).join("");

/** A tool call as the SDK keeps it on a message. */
export type ToolCall = { name: string; input?: Record<string, unknown> | null; result?: string | null };

export type Archive = { artifactId: number } | { problem: "tooLarge" | "notShared"; detail: string };
export type Turn = { files: string[]; otherFiles: boolean; archive: Archive | null; fetchFailed: boolean; machineDown: boolean };

/** Whether a version already holds `archive`: a reply that shares it is an earlier request's (BUILD-27). */
export const heldArchive = (archive: Archive | null, versions: Pick<Version, "artifactId">[]) =>
  archive !== null && "artifactId" in archive && versions.some((v) => v.artifactId === archive.artifactId);

/** What a request changed, as its version records it. */
export type Change = Pick<Version, "summary" | "files" | "otherFiles">;

/** A turn's change; Base's hand-over request takes the change of the request it hands over (BUILD-30). */
export const changeOf = (turn: Turn, content: string, carried: Change | null): Change =>
  carried
    ? { summary: carried.summary, files: [...new Set([...carried.files, ...turn.files])].sort(), otherFiles: carried.otherFiles || turn.otherFiles }
    : { summary: cutSummary(content), files: turn.files, otherFiles: turn.otherFiles };

/** A turn that changed the app, or hands over a request that did, and shared no archive (BUILD-29–31). */
export const unhanded = (turn: Turn, carried: Change | null) => !turn.archive && (turn.files.length > 0 || turn.otherFiles || carried !== null);

const APP = "/workspace/app/";
const bookkeeping = (path: string) => path === ".base" || path.startsWith(".base/");
// The fetch, the lay-out (or an older turn's restore) and the hand-over (lib/base/prompts.ts), and deleting the shared archive.
const ownCommand = (command: string) => /b64decode|\/workspace\/\.cache\/(base|out)\b|\/workspace\/\.base\/out\b/.test(command);
const fetchCommand = (command: string) => /\bgit clone\b[^\n]*\/workspace\/\.cache\/base\b/.test(command);
// The execute tool's own ending for a command that failed or ran out of time.
const failedRun = (result: string) => /\[Command failed with exit code -?\d+\]|\[Command timed out before completing\]/.test(result);
// The platform's answer once the agent's machine crashed: "the virtual machine is currently unavailable (it crashed …)".
const machineGone = (result: string) => /\bvirtual machine is (currently )?unavailable\b/i.test(result);

/** The files the turn named, whether a command changed others, the archive it shared, whether its last fetch of the skills failed, and whether its machine went down. */
export function readTurn(calls: ToolCall[]): Turn {
  const files = new Set<string>();
  let otherFiles = false;
  let archive: Archive | null = null;
  let fetchFailed = false;
  let machineDown = false;
  for (const call of calls) {
    const input = call.input ?? {};
    if (call.name === "write_file" || call.name === "edit_file") {
      const path = typeof input.file_path === "string" ? input.file_path : "";
      if (!path.startsWith(APP)) continue;
      const relative = path.slice(APP.length);
      if (relative && !bookkeeping(relative)) files.add(relative);
    } else if (call.name === "execute") {
      const command = String(input.command ?? "");
      if (fetchCommand(command)) fetchFailed = failedRun(call.result ?? "");
      if (machineGone(call.result ?? "")) machineDown = true;
      if (ownCommand(command)) continue;
      // "[new or changed in /workspace: a, b and 3 more. The user cannot see these. …]"
      const note = /\[new or changed in \/workspace: ([\s\S]*?)\. /.exec(call.result ?? "");
      const listed = note?.[1].split(/, | and /).map((p) => p.trim().replace(/^app\//, "")) ?? [];
      if (listed.some((p) => p && !bookkeeping(p))) otherFiles = true;
    } else if (call.name === "share_files") {
      const paths = Array.isArray(input.paths) ? input.paths.map(String) : [];
      // An older turn's hand-over is under .base/out (research.md R8).
      if (!paths.some((p) => /\/\.(cache|base)\/out\/[^/]+\.zip$/.test(p))) continue;
      const result = call.result ?? "";
      const shared = /with the user as artifact (\d+)/.exec(result);
      archive = shared
        ? { artifactId: Number(shared[1]) }
        : { problem: /include this link/.test(result) ? "tooLarge" : "notShared", detail: result.slice(0, 300) };
    }
  }
  return { files: [...files].sort(), otherFiles, archive, fetchFailed, machineDown };
}

/** Project `id`'s versions in `records`, oldest first. */
export function versionsOf(records: Metadata, id: number): Version[] {
  const prefix = `base:version:${id}:`;
  return Object.entries(records)
    .filter(([key, value]) => key.startsWith(prefix) && value && typeof value === "object")
    .map(([, value]) => value as Version)
    .sort((a, b) => a.n - b.n);
}

export const saveVersion = (org: string, id: number, version: Version) => saveRecord(org, versionKey(id, version.n), version);

/** A version that waits for its preview. */
export const preparing = (): VersionPreview => ({
  status: "preparing",
  deploymentId: null,
  error: null,
  detail: null,
  logTail: null,
  readyAt: null,
  tookMs: null,
});
