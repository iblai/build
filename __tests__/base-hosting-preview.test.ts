import { afterEach, describe, expect, it, vi } from "vitest";
import { addressTaken, deployPreview, doneState, pollDeploy, pushInFlight, refusalText, takeDown, type HostingRow } from "../lib/base/hosting";
import { PlatformError } from "../lib/base/dm";
import { fakePlatform } from "./fake-platform";

const row = (over: Partial<HostingRow> = {}): HostingRow => ({
  id: 42,
  name: "crm-7-preview",
  site_url: "https://crm-7-preview-aaaaaa.iblai.me",
  push_state: "pending",
  last_deployment_id: "",
  deployment: null,
  ...over,
});
const deployment = (ready_state: string, over = {}) => ({ id: "dpl_new", ready_state, created_at: 1_000, ready_at: 61_000, ...over });

describe("when a deploy is done", () => {
  it("waits for the new push and a terminal state", () => {
    expect(doneState(row(), "")).toBeNull();
    expect(doneState(row({ push_state: "uploading" }), "")).toBeNull();
    expect(doneState(row({ push_state: "pushed", last_deployment_id: "dpl_old", deployment: deployment("READY", { id: "dpl_old" }) }), "dpl_old")).toBeNull();
    expect(doneState(row({ push_state: "pushed", last_deployment_id: "dpl_new", deployment: null }), "dpl_old")).toBeNull();
    expect(doneState(row({ push_state: "pushed", last_deployment_id: "dpl_new", deployment: deployment("BUILDING") }), "")).toBeNull();
  });

  it("reads ready, a failed build with its last lines, a failed push and a cancel", () => {
    expect(doneState(row({ push_state: "pushed", last_deployment_id: "dpl_new", deployment: deployment("READY") }), "")).toEqual({
      status: "ready", deploymentId: "dpl_new", error: null, detail: null, logTail: null, readyAt: new Date(61_000).toISOString(), tookMs: 60_000,
    });
    const built = doneState(row({ push_state: "pushed", last_deployment_id: "dpl_new", deployment: deployment("ERROR", { error_message: "Command failed", ready_at: null }), build_log_tail: ["a", "b"] }), "");
    expect(built).toMatchObject({ status: "failed", error: "build", detail: "Command failed", logTail: "a\nb" });
    expect(doneState(row({ push_state: "failed", push_error: "internal error during push" }), "")).toMatchObject({ status: "failed", error: "push", detail: "internal error during push" });
    expect(doneState(row({ push_state: "pushed", last_deployment_id: "d2", deployment: deployment("CANCELED") }), "")).toMatchObject({ error: "canceled", detail: "CANCELED" });
    expect(doneState(row({ push_state: "pushed", last_deployment_id: "d2", deployment: deployment("ERROR", { error_message: "", error_code: "" }) }), "")).toMatchObject({ detail: null, logTail: null });
  });
});

describe("deploying a preview", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("generates an address on the first deploy and tries another when one is taken", async () => {
    let taken = 2;
    const calls = fakePlatform([
      ["POST", /hosting\/deployment\/$/, () => (taken-- > 0 ? { status: 409, body: { error: "Domain 'x' is already in use; choose a different subdomain" } } : { status: 202, body: row() })],
    ]);
    const random = vi.fn<() => number>(() => 0);
    const { preview } = await deployPreview("acme", "ada", "crm-7", new Blob(["zip"]), null, random);
    expect(preview).toEqual({ project: "crm-7-preview", hostingPk: 42, subdomain: "crm-7-preview-aaaaaa", siteUrl: row().site_url });
    expect(calls).toHaveLength(3);
    const form = calls[2].body as FormData;
    expect([form.get("project"), form.get("framework"), form.get("subdomain")]).toEqual(["crm-7-preview", "nextjs", "crm-7-preview-aaaaaa"]);
    expect(calls[0].url).toContain("/orgs/acme/users/ada/providers/vercel/hosting/deployment/");
  });

  it("keeps a preview's address on later deploys, and passes other refusals on", async () => {
    const calls = fakePlatform([["POST", /deployment\/$/, () => ({ status: 202, body: row({ last_deployment_id: "dpl_old" }) })]]);
    const existing = { project: "crm-7-preview", hostingPk: 42, subdomain: "keep-me", siteUrl: "https://keep-me.iblai.me" };
    const result = await deployPreview("acme", "ada", "crm-7", new Blob(["zip"]), existing);
    expect(result.preview).toBe(existing);
    expect((calls[0].body as FormData).get("subdomain")).toBeNull();

    fakePlatform([["POST", /deployment\/$/, () => ({ status: 409, body: { error: "A push for this project is already in progress", push_state: "pending" } })]]);
    const refusal = await deployPreview("acme", "ada", "crm-7", new Blob(["zip"]), existing).catch((e: unknown) => e);
    expect(pushInFlight(refusal)).toBe(true);
    expect(addressTaken(refusal)).toBe(false);
    expect(refusalText(refusal)).toBe("A push for this project is already in progress");
    expect(refusalText(new PlatformError(500, "server", null))).toBe("");
  });

  it("polls until done, and gives up after 15 minutes", async () => {
    let polls = 0;
    fakePlatform([
      ["GET", /deployment\/42\/$/, () => (++polls < 3 ? { body: row({ push_state: "uploading" }) } : { body: row({ push_state: "pushed", last_deployment_id: "dpl_new", deployment: deployment("READY") }) })],
    ]);
    const wait = vi.fn<(ms: number) => Promise<void>>(async () => {});
    await expect(pollDeploy("acme", "ada", 42, "", { wait })).resolves.toMatchObject({ status: "ready" });
    expect(wait).toHaveBeenCalledTimes(2);

    fakePlatform([["GET", /deployment\/42\/$/, () => ({ body: row({ push_state: "uploading" }) })]]);
    let clock = 0;
    const result = await pollDeploy("acme", "ada", 42, "", { wait, now: () => (clock += 5 * 60 * 1000) });
    expect(result).toMatchObject({ status: "failed", error: "timeout" });
  });

  it("polls through a dropped connection, a throttle or a failed read, and stops on a refusal", async () => {
    const answers = [
      () => {
        throw new TypeError("network changed");
      },
      () => ({ status: 429, body: { detail: "throttled" } }),
      () => ({ status: 502, body: null }),
      () => ({ body: row({ push_state: "pushed", last_deployment_id: "dpl_new", deployment: deployment("READY") }) }),
    ];
    fakePlatform([["GET", /deployment\/42\/$/, () => answers.shift()!()]]);
    const wait = vi.fn<(ms: number) => Promise<void>>(async () => {});
    await expect(pollDeploy("acme", "ada", 42, "", { wait })).resolves.toMatchObject({ status: "ready" });
    expect(wait).toHaveBeenCalledTimes(3);

    fakePlatform([["GET", /deployment\/42\/$/, () => ({ status: 403, body: { detail: "no" } })]]);
    await expect(pollDeploy("acme", "ada", 42, "", { wait })).rejects.toMatchObject({ kind: "forbidden" });

    // Still failing when the 15 minutes are up: the last failure is the answer.
    fakePlatform([["GET", /deployment\/42\/$/, () => ({ status: 503, body: null })]]);
    let clock = 0;
    await expect(pollDeploy("acme", "ada", 42, "", { wait, now: () => (clock += 5 * 60 * 1000) })).rejects.toMatchObject({ kind: "server" });
  });

  it("takes an app down by deleting its hosting project", async () => {
    const calls = fakePlatform([["DELETE", /deployment\/42\/$/, () => ({ status: 204 })]]);
    await takeDown("acme", "ada", 42);
    expect(calls[0].method).toBe("DELETE");
  });
});
