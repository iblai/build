import { afterEach, describe, expect, it, vi } from "vitest";
import { callsOf, savedReply } from "../lib/base/history";
import { readTurn } from "../lib/base/versions";
import { fakePlatform, type Route } from "./fake-platform";

/** A reply's intermediate messages as the platform saves them: calls on `ai` entries, results as `tool` entries. */
const intermediate = [
  { type: "ai", data: { type: "ai", tool_calls: [{ id: "c1", name: "write_file", args: { file_path: "/workspace/app/app/page.tsx", content: "x" } }] } },
  { type: "tool", data: { type: "tool", name: "write_file", tool_call_id: "c1", content: "ok" } },
  { type: "ai", data: { type: "ai", tool_calls: [{ id: "c2", name: "share_files", args: { paths: ["/workspace/.base/out/v1.zip"] } }] } },
  {
    type: "tool",
    data: { type: "tool", name: "share_files", tool_call_id: "c2", content: "Shared /workspace/.base/out/v1.zip with the user as artifact 3741 (v1.zip)" },
  },
  { type: "ai", data: { type: "ai", tool_calls: [{ id: "c3", name: "execute", args: { command: "ls" } }] } },
  { type: "tool", data: { type: "tool", tool_call_id: "c3", content: [{ text: "listed" }] } },
];

const session = (results: unknown[]): Route[] => [["GET", /\/users\/ada\/sessions\/s-1\/$/, () => ({ body: { count: results.length, results } })]];

describe("history", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("pairs each saved call with its result, so the turn reads as it streamed", () => {
    const calls = callsOf(intermediate);
    expect(calls).toEqual([
      { name: "write_file", input: { file_path: "/workspace/app/app/page.tsx", content: "x" }, result: "ok" },
      { name: "share_files", input: { paths: ["/workspace/.base/out/v1.zip"] }, result: expect.stringContaining("artifact 3741") },
      { name: "execute", input: { command: "ls" }, result: '[{"text":"listed"}]' },
    ]);
    expect(readTurn(calls)).toEqual({ files: ["app/page.tsx"], otherFiles: false, archive: { artifactId: 3741 }, fetchFailed: false, machineDown: false });
  });

  it("leaves a call whose result never came without one", () => {
    expect(callsOf([{ type: "ai", data: { tool_calls: [{ name: "ls" }] } }])).toEqual([{ name: "ls", input: {}, result: null }]);
  });

  it("finds the newest reply saved since the request started, in the platform's own time format", async () => {
    fakePlatform([
      ...session([
        { type: "ai", content: "Built v2", timestamp: "2026-12-03 20:54:43.554836+00:00", additional_kwargs: { __intermediate_messages__: intermediate } },
        { type: "human", content: "a CRM", timestamp: "2026-12-03 20:54:43.542386+00:00" },
        { type: "ai", content: "Built v1", timestamp: "2026-12-03 20:40:00.000000+00:00" },
      ]),
    ]);
    const reply = await savedReply("acme", "ada", "s-1", "2026-12-03T20:48:19.188Z");
    expect(reply?.content).toBe("Built v2");
    expect(reply?.calls).toHaveLength(3);
  });

  it("holds nothing when the platform saved no reply since the request started", async () => {
    fakePlatform([...session([{ type: "ai", content: "Built v1", timestamp: "2026-12-03 20:40:00.000000+00:00" }])]);
    expect(await savedReply("acme", "ada", "s-1", "2026-12-03T20:48:19.188Z")).toBeNull();
  });

  it("reads a reply saved without intermediate messages as one with no calls", async () => {
    fakePlatform([...session([{ type: "ai", timestamp: "2026-12-03T21:00:00Z" }])]);
    expect(await savedReply("acme", "ada", "s-1", "2026-12-03T20:48:19.188Z")).toEqual({ content: "", calls: [] });
  });

  it("names a refused read by its kind", async () => {
    fakePlatform([["GET", /sessions\/s-1\/$/, () => ({ status: 403, body: { detail: "no" } })]]);
    await expect(savedReply("acme", "ada", "s-1", "2026-12-03T20:48:19.188Z")).rejects.toMatchObject({ kind: "forbidden" });
  });
});
