import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { preparePreview, type DetailUpdate } from "../lib/base/pipeline";
import type { DeployResult } from "../lib/base/hosting";
import type { ProjectDetail } from "../lib/base/projects";
import { preparing, type Version } from "../lib/base/versions";
import { fakePlatform, type Route } from "./fake-platform";

const version: Version = { n: 2, at: "t", summary: "s", files: [], otherFiles: false, artifactId: 123, preview: preparing() };
const ready: DeployResult = { status: "ready", deploymentId: "dpl", error: null, detail: null, logTail: null, readyAt: "r", tookMs: 9 };

function harness(routes: Route[], preview: ProjectDetail["preview"] = null) {
  let detail: ProjectDetail = { sessionId: "s", slug: "crm-7", preview, published: null, latestVersion: 2, latestReadyVersion: 1, request: null };
  const update = vi.fn<DetailUpdate>(async (change) => (detail = change(detail)));
  // The test's own routes first: the first match answers.
  const calls = fakePlatform([
    ...routes,
    ["PATCH", /platform-metadata/, ({ body }) => ({ body })],
    ["GET", /artifacts\/123\/$/, () => ({ body: { is_binary: true, binary_content: btoa("PK"), metadata: { binary_size: 2 } } })],
  ]);
  const poll = vi.fn<(...args: unknown[]) => Promise<DeployResult>>(async () => ready);
  const wait = vi.fn<(ms: number) => Promise<void>>(async () => {});
  const run = (v = version) => preparePreview({ org: "acme", owner: "ada", id: 7, version: v, detail: () => detail, update, poll, wait });
  return { run, calls, update, poll, wait, detail: () => detail };
}

const accepted = (over = {}) => ({ status: 202, body: { id: 42, site_url: "https://crm-7-preview-x.iblai.me", push_state: "pending", last_deployment_id: "", ...over } });

describe("a version's way into the preview", () => {
  // A save reads its record back 3 s later: the fake clock keeps that read out of the next test.
  beforeEach(() => vi.useFakeTimers({ toFake: ["setTimeout"] }));
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("deploys the archive, records the preview's address once, and marks the version ready", async () => {
    const h = harness([["POST", /deployment\/$/, () => accepted()]]);
    const done = await h.run();
    expect(done.preview).toMatchObject({ status: "ready", deploymentId: "dpl", tookMs: 9 });
    expect(h.detail().preview).toMatchObject({ project: "crm-7-preview", hostingPk: 42, siteUrl: "https://crm-7-preview-x.iblai.me" });
    expect(h.detail().latestReadyVersion).toBe(2);
    expect(h.poll).toHaveBeenCalledWith("acme", "ada", 42, "");
    expect(h.calls.at(-1)?.body).toEqual({ metadata: { "base:version:7:2": done } });
  });

  it("waits out an earlier upload still in flight, then polls from the previous deployment", async () => {
    let busy = 2;
    const existing = { project: "crm-7-preview", hostingPk: 42, subdomain: "x", siteUrl: "https://x" };
    const h = harness(
      [["POST", /deployment\/$/, () => (busy-- > 0 ? { status: 409, body: { error: "A push for this project is already in progress", push_state: "uploading" } } : accepted({ last_deployment_id: "dpl_1" }))]],
      existing,
    );
    await h.run();
    expect(h.wait).toHaveBeenCalledTimes(2);
    expect(h.poll).toHaveBeenCalledWith("acme", "ada", 42, "dpl_1");
    expect(h.update).toHaveBeenCalledTimes(1);
  });

  it("fails the version with its reason: no archive, an unreadable one, a refusal, a failed build", async () => {
    let h = harness([]);
    await expect(h.run({ ...version, artifactId: null })).resolves.toMatchObject({ preview: { status: "failed", error: "missing" } });

    h = harness([["GET", /artifacts\/123\/$/, () => ({ body: { is_binary: true } })]]);
    await expect(h.run()).resolves.toMatchObject({ preview: { status: "failed", error: "unreadable" } });

    h = harness([["POST", /deployment\/$/, () => ({ status: 402, body: { error: "payment_required" } })]]);
    await expect(h.run()).resolves.toMatchObject({ preview: { status: "failed", error: "refused", detail: "payment_required" } });

    h = harness([["POST", /deployment\/$/, () => ({ status: 403, body: {} })]]);
    await expect(h.run()).resolves.toMatchObject({ preview: { error: "refused", detail: "forbidden" } });

    h = harness([["POST", /deployment\/$/, () => accepted()]]);
    h.poll.mockResolvedValueOnce({ ...ready, status: "failed", error: "build", detail: "Command failed", logTail: "x" });
    const built = await h.run();
    expect(built.preview).toMatchObject({ status: "failed", error: "build", logTail: "x" });
    expect(h.detail().latestReadyVersion).toBe(1);
  });

  it("lets an archive the platform could not read, and a dropped connection, fail loudly", async () => {
    const h = harness([["GET", /artifacts\/123\/$/, () => ({ status: 500, body: {} })]]);
    await expect(h.run()).rejects.toMatchObject({ kind: "server" });
    vi.stubGlobal("fetch", vi.fn<() => Promise<Response>>(async () => Promise.reject(new TypeError("offline"))));
    await expect(h.run()).rejects.toMatchObject({ kind: "network" });
  });
});
