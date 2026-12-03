import { afterEach, describe, expect, it, vi } from "vitest";
import { listSummaries, stateOf } from "../lib/base/list";
import type { ProjectDetail, ProjectRow } from "../lib/base/projects";
import { preparing, type Version } from "../lib/base/versions";
import { fakePlatform } from "./fake-platform";

afterEach(() => vi.unstubAllGlobals());

const NOW = Date.parse("2026-12-03T12:00:00.000Z");
const ago = (minutes: number) => new Date(NOW - minutes * 60_000).toISOString();
const detail = (over: Partial<ProjectDetail> = {}): ProjectDetail => ({
  sessionId: "s",
  slug: "crm-1",
  preview: null,
  published: null,
  latestVersion: 0,
  latestReadyVersion: null,
  request: null,
  ...over,
});
const version = (n: number, status: "preparing" | "ready" | "failed"): Version => ({
  n,
  at: ago(10 - n),
  summary: "",
  files: [],
  otherFiles: false,
  artifactId: n,
  preview: { ...preparing(), status },
});
const live = { project: "crm-1", hostingPk: 1, subdomain: "crm", siteUrl: "https://crm.iblai.me", at: ago(5) };

describe("a project's state", () => {
  it("reads a request at work first, then its newest version, then publishing", () => {
    expect(stateOf(null, [], NOW)).toBe("unfinished");
    expect(stateOf(detail(), [], NOW)).toBe("new");
    const working = detail({ request: { startedAt: ago(2), endedAt: null, outcome: null, beatAt: ago(0.2) } });
    expect(stateOf(working, [version(1, "failed")], NOW)).toBe("building");
    expect(stateOf(detail({ latestReadyVersion: 1 }), [version(1, "ready"), version(2, "preparing")], NOW)).toBe("preparing");
    expect(stateOf(detail({ latestReadyVersion: 1 }), [version(1, "ready"), version(2, "failed")], NOW)).toBe("failed");
    expect(stateOf(detail({ latestReadyVersion: 1 }), [version(1, "ready")], NOW)).toBe("ready");
    expect(stateOf(detail({ latestReadyVersion: 1, published: { ...live, version: 1 } }), [version(1, "ready")], NOW)).toBe("live");
    expect(stateOf(detail({ latestReadyVersion: 2, published: { ...live, version: 1 } }), [version(1, "ready"), version(2, "ready")], NOW)).toBe("behind");
  });

  it("reads a request over 25 minutes old, or one whose page stopped marking it, as ended", () => {
    expect(stateOf(detail({ request: { startedAt: ago(26), endedAt: null, outcome: null, beatAt: ago(0.2) } }), [], NOW)).toBe("new");
    expect(stateOf(detail({ request: { startedAt: ago(3), endedAt: null, outcome: null, beatAt: ago(2) } }), [], NOW)).toBe("new");
  });
});

describe("listing the platform's projects", () => {
  const row = (id: number, owner: string, agent = "agent-1"): ProjectRow => ({
    id,
    name: `p${id}`,
    description: "",
    shared: true,
    owner_username: owner,
    created_at: ago(60),
    updated_at: ago(id),
    mentors: [{ unique_id: agent }],
  });

  it("keeps Base's projects, reads each owner's records once, and pages on", async () => {
    const calls = fakePlatform([
      [
        "GET",
        /\/projects\/\?/,
        () => ({ body: { count: 40, next: "more", results: [row(1, "ada"), row(2, "bo"), row(3, "ada"), row(4, "ada", "someone-else")] } }),
      ],
      ["GET", /platform-metadata\/\?platform_key=acme$/, () => ({ body: { metadata: { "base:project:1": detail({ latestReadyVersion: 1 }), "base:version:1:1": version(1, "ready"), "base:project:3": detail() } } })],
      ["GET", /platform-metadata\/\?platform_key=acme&username=bo$/, () => ({ body: { metadata: {} } })],
    ]);
    const page = await listSummaries("acme", "ada", "agent-1", 0, 20, NOW);
    expect(calls[0].url).toContain("/orgs/acme/projects/?shared=true&ordering=-updated_at&limit=20&offset=0");
    expect(calls.filter((c) => c.url.includes("platform-metadata"))).toHaveLength(2);
    expect(page.summaries.map((s) => [s.row.id, s.state, s.latest?.n ?? null])).toEqual([
      [1, "ready", 1],
      [2, "unfinished", null],
      [3, "new", null],
    ]);
    expect([page.more, page.next]).toEqual([true, 20]);
  });

  it("fails loudly when an owner's records do not load", async () => {
    fakePlatform([
      ["GET", /\/projects\/\?/, () => ({ body: { count: 1, next: null, results: [row(1, "bo")] } })],
      ["GET", /platform-metadata/, () => ({ status: 503, body: null })],
    ]);
    await expect(listSummaries("acme", "ada", "agent-1", 0, 20, NOW)).rejects.toMatchObject({ kind: "server" });
  });
});
