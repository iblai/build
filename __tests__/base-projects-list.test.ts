import { afterEach, describe, expect, it, vi } from "vitest";
import { errorKind } from "../lib/base/dm";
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
  const offsetOf = (url: string) => Number(new URL(url).searchParams.get("offset"));

  it("asks the platform for the builder's own, keeps Base's, reads their records once, and pages on", async () => {
    const calls = fakePlatform([
      ["GET", /\/projects\/\?/, () => ({ body: { count: 40, next: "more", results: [row(1, "ada"), row(3, "ada"), row(4, "ada", "someone-else")] } })],
      ["GET", /platform-metadata\/\?platform_key=acme$/, () => ({ body: { metadata: { "base:project:1": detail({ latestReadyVersion: 1 }), "base:version:1:1": version(1, "ready"), "base:project:3": detail() } } })],
    ]);
    const page = await listSummaries("acme", "ada", "agent-1", "mine", 0, 2, NOW);
    expect(calls[0].url).toContain("/orgs/acme/projects/?shared=true&ordering=-updated_at&limit=20&offset=0&username=ada");
    expect(calls.filter((c) => c.url.includes("platform-metadata"))).toHaveLength(1);
    expect(page.summaries.map((s) => [s.row.id, s.state, s.latest?.n ?? null])).toEqual([
      [1, "ready", 1],
      [3, "new", null],
    ]);
    expect([page.more, page.next]).toEqual([true, 20]);
  });

  it("reads on past pages holding none of a tab's projects, until it has some or the list ends (FIND-05)", async () => {
    const calls = fakePlatform([
      [
        "GET",
        /\/projects\/\?/,
        ({ url }) =>
          offsetOf(url) === 0
            ? { body: { count: 103, next: "more", results: [row(1, "ada"), row(2, "ada")] } }
            : { body: { count: 103, next: null, results: [row(101, "ada"), row(102, "bo"), row(103, "cy")] } },
      ],
      ["GET", /platform-metadata\/\?platform_key=acme&username=bo$/, () => ({ body: { metadata: { "base:project:102": detail() } } })],
      ["GET", /platform-metadata\/\?platform_key=acme&username=cy$/, () => ({ body: { metadata: {} } })],
    ]);
    const page = await listSummaries("acme", "ada", "agent-1", "shared", 0, 20, NOW);
    // One read, then four at once: the list ends on the second page, and what lies past it is dropped.
    const lists = calls.filter((c) => c.url.includes("/projects/?"));
    expect(lists.map((c) => offsetOf(c.url))).toEqual([0, 100, 200, 300, 400]);
    expect(lists[1].url).toContain("=-updated_at&limit=100&offset=100");
    expect(page.summaries.map((s) => [s.row.id, s.row.owner_username, s.state])).toEqual([
      [102, "bo", "new"],
      [103, "cy", "unfinished"],
    ]);
    expect([page.more, page.next]).toEqual([false, 200]);
  });

  it("stops at a page with enough, leaving the rest for Show more", async () => {
    const calls = fakePlatform([
      ["GET", /\/projects\/\?/, () => ({ body: { count: 500, next: "more", results: [row(1, "bo"), row(2, "ada"), row(3, "bo")] } })],
      ["GET", /platform-metadata\/\?platform_key=acme&username=bo$/, () => ({ body: { metadata: {} } })],
    ]);
    const page = await listSummaries("acme", "ada", "agent-1", "shared", 300, 2, NOW);
    expect(calls.filter((c) => c.url.includes("/projects/?")).map((c) => offsetOf(c.url))).toEqual([300]);
    expect(page.summaries.map((s) => s.row.id)).toEqual([1, 3]);
    expect([page.more, page.next]).toEqual([true, 400]);
  });

  it("ends a list whose page comes back empty, and gives up reading after fifty pages with nothing of the tab's", async () => {
    fakePlatform([["GET", /\/projects\/\?/, () => ({ body: { count: 9, next: "more", results: [] } })]]);
    expect(await listSummaries("acme", "ada", "agent-1", "mine", 0, 20, NOW)).toEqual({ summaries: [], more: false, next: 20 });

    const calls = fakePlatform([["GET", /\/projects\/\?/, () => ({ body: { count: 9999, next: "more", results: [row(1, "ada", "someone-else")] } })]]);
    expect(await listSummaries("acme", "ada", "agent-1", "mine", 0, 20, NOW)).toEqual({ summaries: [], more: true, next: 1000 });
    expect(calls).toHaveLength(50);
    // A look that only needs to know whether there is one stops sooner.
    calls.length = 0;
    expect(await listSummaries("acme", "ada", "agent-1", "shared", 0, 1, NOW, 5)).toEqual({ summaries: [], more: true, next: 500 });
    expect(calls).toHaveLength(5);
  });

  it("marks only the rows of an owner whose records can't be read, with the failure (PROJ-16)", async () => {
    const calls = fakePlatform([
      ["GET", /\/projects\/\?/, () => ({ body: { count: 3, next: null, results: [row(1, "bo"), row(2, "cy"), row(3, "bo")] } })],
      ["GET", /platform-metadata\/\?platform_key=acme&username=cy$/, () => ({ body: { metadata: { "base:project:2": detail() } } })],
      ["GET", /platform-metadata\/\?platform_key=acme&username=bo$/, () => ({ status: 404, body: { detail: "Not found." } })],
    ]);
    const page = await listSummaries("acme", "ada", "agent-1", "shared", 0, 20, NOW);
    expect(calls.filter((c) => c.url.includes("platform-metadata"))).toHaveLength(2);
    expect(page.summaries.map((s) => [s.row.id, s.state, s.problem ? errorKind(s.problem) : null])).toEqual([
      [1, "unreadable", "notFound"],
      [2, "new", null],
      [3, "unreadable", "notFound"],
    ]);
  });

  it("fails loudly when the list itself does not load", async () => {
    fakePlatform([["GET", /\/projects\/\?/, () => ({ status: 503, body: null })]]);
    await expect(listSummaries("acme", "ada", "agent-1", "mine", 0, 20, NOW)).rejects.toMatchObject({ kind: "server" });
  });
});
