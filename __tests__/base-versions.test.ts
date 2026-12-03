import { afterEach, describe, expect, it, vi } from "vitest";
import { cutSummary, preparing, readTurn, saveVersion, versionsOf, type Version } from "../lib/base/versions";
import { fakePlatform } from "./fake-platform";

const restore = { name: "execute", input: { command: "python3 - \"/u/ab_base-starter.zip.b64.txt\" <<'PY'\nbase64.b64decode(…)" }, result: "restored 82 files\n[new or changed in /workspace: app/a.ts, app/b.ts and 18 more. The user cannot see these.]" };
const handOver = { name: "execute", input: { command: "python3 - <<'PY'\nout = f\"/workspace/.base/out/v{int(time.time())}.zip\"" }, result: "/workspace/.base/out/v17.zip 252668\n[new or changed in /workspace: .base/out/v17.zip. The user cannot see these.]" };
const share = (result: string) => ({ name: "share_files", input: { paths: ["/workspace/.base/out/v17.zip"] }, result });

describe("what a turn did", () => {
  it("lists the files it wrote or edited under the app, without Base's bookkeeping", () => {
    const turn = readTurn([
      restore,
      { name: "write_file", input: { file_path: "/workspace/app/app/(app)/page.tsx", content: "x" } },
      { name: "edit_file", input: { file_path: "/workspace/app/messages/en.json", old_string: "a", new_string: "b" } },
      { name: "write_file", input: { file_path: "/workspace/app/.base/deleted", content: "x" } },
      { name: "write_file", input: { file_path: "/tmp/scratch.txt", content: "x" } },
      { name: "write_file", input: { file_path: "/workspace/app/messages/en.json", content: "y" } },
      handOver,
      share("Shared /workspace/.base/out/v17.zip with the user as artifact 123 (v17.zip); it is displayed to them automatically."),
      { name: "execute", input: { command: "rm /workspace/.base/out/v17.zip" }, result: "" },
    ]);
    expect(turn).toEqual({ files: ["app/(app)/page.tsx", "messages/en.json"], otherFiles: false, archive: { artifactId: 123 } });
  });

  it("says when a command of the agent's own changed other files", () => {
    const changed = { name: "execute", input: { command: "sed -i s/a/b/ app/x.ts" }, result: "\n[new or changed in /workspace: app/x.ts. The user cannot see these.]" };
    const quiet = { name: "execute", input: { command: "ls" }, result: "app\n" };
    expect(readTurn([quiet]).otherFiles).toBe(false);
    expect(readTurn([quiet, changed]).otherFiles).toBe(true);
    expect(readTurn([{ ...changed, result: "[new or changed in /workspace: .base/x and app/.base/deleted. …]" }]).otherFiles).toBe(false);
  });

  it("names an archive that was too large or not shared, and ignores other shares", () => {
    expect(readTurn([share("Shared /workspace/.base/out/v17.zip — include this link in your answer: [v17.zip](https://x)")]).archive).toEqual({
      problem: "tooLarge",
      detail: "Shared /workspace/.base/out/v17.zip — include this link in your answer: [v17.zip](https://x)",
    });
    expect(readTurn([share("Could not share /workspace/.base/out/v17.zip: gone")]).archive).toMatchObject({ problem: "notShared" });
    expect(readTurn([{ name: "share_files", input: { paths: ["/workspace/app/notes.md"] }, result: "Shared … as artifact 9" }]).archive).toBeNull();
    expect(readTurn([{ name: "share_files", input: null, result: null }]).archive).toBeNull();
    expect(readTurn([{ name: "write_file", input: { file_path: 7 } }]).files).toEqual([]);
  });

  it("cuts a summary on a whole character", () => {
    expect(cutSummary("  ok  ")).toBe("ok");
    expect(Array.from(cutSummary("😀".repeat(1200))).length).toBe(1000);
  });

  it("keeps a summary as plain text, not the agent's Markdown", () => {
    expect(cutSummary("## Done\nAssumed a **personal workspace**, *USD* and `en` [docs](https://x.test).")).toBe(
      "Done\nAssumed a personal workspace, USD and en docs.",
    );
    expect(cutSummary("Changed my_file_name.ts and 2*3*4; kept __init__.py")).toBe("Changed my_file_name.ts and 2*3*4; kept __init__.py");
  });
});

describe("version records", () => {
  afterEach(() => vi.unstubAllGlobals());

  const v = (n: number): Version => ({ n, at: "2026-12-03T10:00:00Z", summary: "s", files: [], otherFiles: false, artifactId: n, preview: preparing() });

  it("reads one project's versions in order, from its owner's record", () => {
    const records = { "base:version:7:2": v(2), "base:version:7:1": v(1), "base:version:70:1": v(1), "base:project:7": {}, "base:version:7:3": null };
    expect(versionsOf(records, 7).map((x) => x.n)).toEqual([1, 2]);
  });

  it("saves a version under its own key and fails when the platform did not keep it", async () => {
    let kept: unknown = null;
    const calls = fakePlatform([
      ["PATCH", /platform-metadata/, ({ body }) => ({ body: { metadata: { ...(body as { metadata: object }).metadata, ...(kept === "lost" ? { "base:version:7:1": null } : {}) } } })],
    ]);
    await expect(saveVersion("acme", 7, v(1))).resolves.toEqual(v(1));
    expect(calls[0].body).toEqual({ metadata: { "base:version:7:1": v(1) } });
    kept = "lost";
    await expect(saveVersion("acme", 7, v(1))).rejects.toMatchObject({
      kind: "server",
      body: "the platform did not keep base:version:7:1",
    });
  });
});
