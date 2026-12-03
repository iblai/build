/**
 * Deploys (research.md R-C1–C4; skill `/iblai-api-hosting`): a version's zip to a hosting project
 * named after the Base project, polled until data-model.md's rule says it is done.
 */
import { dmFetch, PlatformError } from "./dm";
import { previewSubdomain, subdomainProblem } from "./names";
import type { Hosted } from "./projects";
import type { PreviewProblem } from "./versions";

/** The hosting project as the DM serializes it (`hosting_views.py` at b6bb4c510). */
export type HostingRow = {
  id: number;
  name: string;
  site_url: string;
  push_state: "" | "pending" | "uploading" | "pushed" | "failed";
  push_error?: string;
  last_deployment_id?: string;
  deployment?: {
    id: string;
    ready_state: string;
    created_at?: number | null;
    ready_at?: number | null;
    error_code?: string;
    error_message?: string;
  } | null;
  build_log_tail?: string[];
};

export type DeployResult = {
  status: "ready" | "failed";
  deploymentId: string | null;
  error: PreviewProblem | null;
  detail: string | null;
  logTail: string | null;
  readyAt: string | null;
  tookMs: number | null;
};

/** A preview or publish gives up after this long (research.md R-C6). */
export const DEPLOY_LIMIT_MS = 15 * 60 * 1000;
const TERMINAL = new Set(["READY", "ERROR", "CANCELED", "NOT_FOUND"]);

const enc = encodeURIComponent;
const deploymentPath = (org: string, owner: string) =>
  `/api/ai-mentor/orgs/${enc(org)}/users/${enc(owner)}/providers/vercel/hosting/deployment/`;

/** The platform's own sentence in a refusal, if it gave one. */
export function refusalText(error: unknown): string {
  const body = error instanceof PlatformError ? (error.body as { error?: unknown; detail?: unknown } | null) : null;
  const text = body?.error ?? body?.detail;
  return typeof text === "string" ? text : "";
}

/** 409: another project, on any platform, holds the address. */
export const addressTaken = (error: unknown) =>
  error instanceof PlatformError && error.status === 409 && /already in use|already taken/i.test(refusalText(error));

/** 409: this project's previous upload is still in flight. */
export const pushInFlight = (error: unknown) =>
  error instanceof PlatformError && error.status === 409 && !!(error.body as { push_state?: string } | null)?.push_state;

/** Uploads `zip` to hosting project `project`; `subdomain` only on its first deploy. */
export function deploy(org: string, owner: string, project: string, zip: Blob, subdomain?: string) {
  const form = new FormData();
  form.append("file", zip, "app.zip");
  form.append("project", project);
  form.append("framework", "nextjs");
  if (subdomain) form.append("subdomain", subdomain);
  return dmFetch<HostingRow>(deploymentPath(org, owner), { form });
}

/** Deploys to the project's preview; the first deploy generates its address and tries another on a clash. */
export async function deployPreview(
  org: string,
  owner: string,
  slug: string,
  zip: Blob,
  preview: Hosted | null,
  random = Math.random,
): Promise<{ row: HostingRow; preview: Hosted }> {
  const project = `${slug}-preview`;
  for (let attempt = 1; ; attempt++) {
    const subdomain = preview ? undefined : previewSubdomain(slug, random);
    try {
      const row = await deploy(org, owner, project, zip, subdomain);
      return {
        row,
        preview: preview ?? { project, hostingPk: row.id, subdomain: subdomain as string, siteUrl: row.site_url },
      };
    } catch (error) {
      if (preview || attempt >= 5 || !addressTaken(error)) throw error;
    }
  }
}

/** Why an address cannot be published to: named beside the field, and nothing is published (PUB-02, PUB-03). */
export class AddressProblem extends Error {
  constructor(readonly reason: "empty" | "format" | "reserved" | "taken") {
    super(`address ${reason}`);
    this.name = "AddressProblem";
  }
}

/** Deploys to the project's published app: the first publish checks and takes `subdomain`, later ones keep the address (FR-016, FR-019). */
export async function deployPublished(
  org: string,
  owner: string,
  slug: string,
  zip: Blob,
  published: Hosted | null,
  subdomain: string,
): Promise<{ row: HostingRow; hosted: Hosted }> {
  const problem = published ? null : subdomainProblem(subdomain);
  if (problem) throw new AddressProblem(problem);
  try {
    const row = await deploy(org, owner, slug, zip, published ? undefined : subdomain);
    return { row, hosted: published ?? { project: slug, hostingPk: row.id, subdomain, siteUrl: row.site_url } };
  } catch (error) {
    if (!published && addressTaken(error)) throw new AddressProblem("taken");
    throw error;
  }
}

/** Done by data-model.md States: a failed push, or a new deployment in a terminal state. Null while it runs. */
export function doneState(row: HostingRow, before: string): DeployResult | null {
  const failed = (error: PreviewProblem, detail: string | null, logTail: string | null = null): DeployResult => ({
    status: "failed",
    deploymentId: row.deployment?.id ?? null,
    error,
    detail,
    logTail,
    readyAt: null,
    tookMs: null,
  });
  if (row.push_state === "failed") return failed("push", row.push_error || null);
  const d = row.deployment;
  if (row.push_state !== "pushed" || !row.last_deployment_id || row.last_deployment_id === before) return null;
  if (!d || !TERMINAL.has(d.ready_state)) return null;
  if (d.ready_state === "READY") {
    return {
      status: "ready",
      deploymentId: d.id,
      error: null,
      detail: null,
      logTail: null,
      readyAt: new Date(d.ready_at ?? Date.now()).toISOString(),
      tookMs: d.ready_at && d.created_at ? d.ready_at - d.created_at : null,
    };
  }
  if (d.ready_state === "ERROR")
    return failed("build", d.error_message || d.error_code || null, row.build_log_tail?.join("\n") || null);
  return failed("canceled", d.ready_state);
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** A read that may answer on the next poll: the connection dropped, the platform throttled or failed. */
const passing = (error: unknown) => error instanceof PlatformError && (error.kind === "network" || error.kind === "busy" || error.kind === "server");

/** Polls hosting project `pk` every few seconds until its deploy after `before` is done, or 15 minutes pass; a passing failure is polled through. */
export async function pollDeploy(
  org: string,
  owner: string,
  pk: number,
  before: string,
  { intervalMs = 4000, limitMs = DEPLOY_LIMIT_MS, now = Date.now, wait = sleep } = {},
): Promise<DeployResult> {
  const start = now();
  for (;;) {
    let row: HostingRow | null = null;
    try {
      row = await dmFetch<HostingRow>(`${deploymentPath(org, owner)}${pk}/`);
    } catch (error) {
      if (!passing(error) || now() - start >= limitMs) throw error;
    }
    const done = row && doneState(row, before);
    if (done) return done;
    if (now() - start >= limitMs)
      return { status: "failed", deploymentId: null, error: "timeout", detail: null, logTail: null, readyAt: null, tookMs: null };
    await wait(intervalMs);
  }
}

/** Takes a published app down: the hosting project goes, and its address is free (research.md R-C4). */
export const takeDown = (org: string, owner: string, pk: number) =>
  dmFetch(`${deploymentPath(org, owner)}${pk}/`, { method: "DELETE" });
