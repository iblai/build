import { afterEach, describe, expect, it, vi } from "vitest";
import { AddressProblem, deployPublished, type DeployResult, type HostingRow, type pollDeploy, type takeDown } from "../lib/base/hosting";
import { PlatformError } from "../lib/base/dm";
import { ArchiveProblem } from "../lib/base/artifacts";
import { PublishBusy, PublishFailed, publishVersion, takeDownPublished } from "../lib/base/publish";
import type { ProjectDetail, Published } from "../lib/base/projects";
import { preparing, type Version } from "../lib/base/versions";
import { fakePlatform } from "./fake-platform";

afterEach(() => vi.unstubAllGlobals());

const row = (over: Partial<HostingRow> = {}): HostingRow => ({
  id: 77,
  name: "crm-7",
  site_url: "https://my-crm.iblai.me",
  push_state: "pending",
  last_deployment_id: "dpl_old",
  deployment: null,
  ...over,
});
const live: Published = { project: "crm-7", hostingPk: 77, subdomain: "my-crm", siteUrl: "https://my-crm.iblai.me", version: 1, at: "2026-12-01T00:00:00.000Z" };
const detail = (over: Partial<ProjectDetail> = {}): ProjectDetail => ({
  sessionId: "s",
  slug: "crm-7",
  preview: null,
  published: null,
  latestVersion: 2,
  latestReadyVersion: 2,
  request: null,
  ...over,
});
const version = (n: number, artifactId: number | null = 5): Version => ({
  n,
  at: "2026-12-02T00:00:00.000Z",
  summary: "",
  files: [],
  otherFiles: false,
  artifactId,
  preview: { ...preparing(), status: "ready" },
});
const result = (status: DeployResult["status"], over: Partial<DeployResult> = {}): DeployResult => ({
  status,
  deploymentId: "dpl_new",
  error: status === "ready" ? null : "build",
  detail: null,
  logTail: null,
  readyAt: status === "ready" ? "2026-12-02T00:05:00.000Z" : null,
  tookMs: null,
  ...over,
});
// The archive route answers a zip inline.
const archive = ["GET", /artifacts\/5\/$/, () => ({ body: { is_binary: true, binary_content: btoa("zip") } })] as const;

/** A detail holder like the workspace's: `update` applies each change in order. */
function holder(start: ProjectDetail) {
  let current = start;
  const update = vi.fn<(change: (d: ProjectDetail) => ProjectDetail) => Promise<void>>(async (change) => {
    current = change(current);
  });
  return { detail: () => current, update };
}

describe("deploying to the published address", () => {
  it("names a bad address before anything is sent", async () => {
    const calls = fakePlatform([]);
    for (const [subdomain, reason] of [["", "empty"], ["My CRM", "format"], ["-crm", "format"], ["admin", "reserved"]] as const) {
      await expect(deployPublished("acme", "ada", "crm-7", new Blob(["z"]), null, subdomain)).rejects.toMatchObject({ reason });
    }
    expect(calls).toHaveLength(0);
  });

  it("takes the chosen address on the first publish and keeps it after", async () => {
    const calls = fakePlatform([["POST", /deployment\/$/, () => ({ status: 202, body: row() })]]);
    const first = await deployPublished("acme", "ada", "crm-7", new Blob(["z"]), null, "my-crm");
    expect(first.hosted).toEqual({ project: "crm-7", hostingPk: 77, subdomain: "my-crm", siteUrl: "https://my-crm.iblai.me" });
    const form = calls[0].body as FormData;
    expect([form.get("project"), form.get("subdomain"), form.get("framework")]).toEqual(["crm-7", "my-crm", "nextjs"]);

    const later = await deployPublished("acme", "ada", "crm-7", new Blob(["z"]), live, "ignored");
    expect(later.hosted).toBe(live);
    expect((calls[1].body as FormData).get("subdomain")).toBeNull();
  });

  it("says an address someone holds is taken, and passes other refusals on", async () => {
    fakePlatform([["POST", /deployment\/$/, () => ({ status: 409, body: { error: "Domain 'my-crm.iblai.me' is already in use" } })]]);
    await expect(deployPublished("acme", "ada", "crm-7", new Blob(["z"]), null, "my-crm")).rejects.toEqual(new AddressProblem("taken"));
    fakePlatform([["POST", /deployment\/$/, () => ({ status: 403, body: { detail: "no" } })]]);
    await expect(deployPublished("acme", "ada", "crm-7", new Blob(["z"]), null, "my-crm")).rejects.toMatchObject({ kind: "forbidden" });
  });
});

describe("publishing a version", () => {
  it("records the app as live only once the deploy is ready", async () => {
    fakePlatform([[...archive], ["POST", /deployment\/$/, () => ({ status: 202, body: row() })]]);
    const { detail: read, update } = holder(detail());
    const poll = vi.fn<typeof pollDeploy>(async () => result("ready"));
    const published = await publishVersion({ org: "acme", owner: "ada", version: version(2), subdomain: "my-crm", detail: read, update, poll });
    expect(poll).toHaveBeenCalledWith("acme", "ada", 77, "dpl_old");
    expect(published).toEqual({ ...live, version: 2, at: "2026-12-02T00:05:00.000Z" });
    expect(read().published).toEqual(published);
  });

  it("frees the address of a first publish that failed, and keeps a live app's on a later one", async () => {
    fakePlatform([[...archive], ["POST", /deployment\/$/, () => ({ status: 202, body: row() })]]);
    const first = holder(detail());
    const remove = vi.fn<typeof takeDown>(async () => undefined);
    const failed = await publishVersion({ org: "acme", owner: "ada", version: version(2), subdomain: "my-crm", detail: first.detail, update: first.update, poll: async () => result("failed", { logTail: "boom" }), remove }).catch((e: unknown) => e);
    expect(failed).toBeInstanceOf(PublishFailed);
    expect((failed as PublishFailed).result.logTail).toBe("boom");
    expect(remove).toHaveBeenCalledWith("acme", "ada", 77);
    expect(first.update).not.toHaveBeenCalled();

    const later = holder(detail({ published: live }));
    remove.mockClear();
    await expect(publishVersion({ org: "acme", owner: "ada", version: version(2), subdomain: "", detail: later.detail, update: later.update, poll: async () => result("failed"), remove })).rejects.toBeInstanceOf(PublishFailed);
    expect(remove).not.toHaveBeenCalled();
    expect(later.detail().published).toBe(live);
  });

  it("says a publish already uploading is in progress, and refuses a version with no archive", async () => {
    fakePlatform([[...archive], ["POST", /deployment\/$/, () => ({ status: 409, body: { error: "A push is already in progress", push_state: "uploading" } })]]);
    const { detail: read, update } = holder(detail({ published: live }));
    await expect(publishVersion({ org: "acme", owner: "ada", version: version(2), subdomain: "", detail: read, update })).rejects.toBeInstanceOf(PublishBusy);
    await expect(publishVersion({ org: "acme", owner: "ada", version: version(2, null), subdomain: "", detail: read, update })).rejects.toEqual(new ArchiveProblem("missing"));
  });
});

describe("taking an app down", () => {
  it("deletes the published project and forgets it; the project stays", async () => {
    const calls = fakePlatform([["DELETE", /deployment\/77\/$/, () => ({ status: 204 })]]);
    const { detail: read, update } = holder(detail({ published: live, preview: { project: "crm-7-preview", hostingPk: 9, subdomain: "p", siteUrl: "https://p.iblai.me" } }));
    await takeDownPublished({ org: "acme", owner: "ada", detail: read, update });
    expect(calls.map((c) => c.method)).toEqual(["DELETE"]);
    expect(read().published).toBeNull();
    expect(read().preview?.hostingPk).toBe(9);
  });

  it("counts an app hosting already removed as down, and keeps it on any other refusal", async () => {
    fakePlatform([["DELETE", /deployment\/77\/$/, () => ({ status: 404, body: { detail: "Not found." } })]]);
    const gone = holder(detail({ published: live }));
    await takeDownPublished({ org: "acme", owner: "ada", detail: gone.detail, update: gone.update });
    expect(gone.detail().published).toBeNull();

    fakePlatform([["DELETE", /deployment\/77\/$/, () => ({ status: 403, body: { detail: "no" } })]]);
    const kept = holder(detail({ published: live }));
    await expect(takeDownPublished({ org: "acme", owner: "ada", detail: kept.detail, update: kept.update })).rejects.toBeInstanceOf(PlatformError);
    expect(kept.detail().published).toBe(live);

    const none = holder(detail());
    const remove = vi.fn<typeof takeDown>(async () => undefined);
    await takeDownPublished({ org: "acme", owner: "ada", detail: none.detail, update: none.update, remove });
    expect(remove).not.toHaveBeenCalled();
  });
});
