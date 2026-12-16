import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { changeOf, cutSummary, heldArchive, preparing, readTurn, saveVersion, unhanded, versionsOf, type Version } from "../lib/base/versions";
import { fakePlatform } from "./fake-platform";

const fetchSkills = { name: "execute", input: { command: "rm -rf /workspace/.cache/base && git clone --depth 1 https://github.com/iblai/base /workspace/.cache/base" }, result: "Cloning into '/workspace/.cache/base'...\n[new or changed in /workspace: .cache/base/README.md and 40 more. The user cannot see these.]" };
const layOut = { name: "execute", input: { command: "python3 - <<'PY'\nsrc, app, aside = \"/workspace/.cache/base/skills/start/iblai-vibe-ops-init/assets/vibe-starter\", \"/workspace/app\", \"/workspace/node_modules\"" }, result: "laid out the starter under 3 kept files\n[new or changed in /workspace: app/a.ts, app/b.ts and 18 more. The user cannot see these.]" };
const handOver = { name: "execute", input: { command: "python3 - <<'PY'\nimport os, time, zipfile\napp = \"/workspace/app\"\nout = \"/workspace/.cache/out/app-\" + time.strftime(\"%Y%m%d-%H%M%S\", time.gmtime()) + \".zip\"" }, result: "/workspace/.cache/out/app-20261209-051500.zip 273122\n" };
const share = (result: string, path = "/workspace/.cache/out/app-20261209-051500.zip") => ({ name: "share_files", input: { paths: [path] }, result });
// An older turn: the starter restored from Base's upload, and the archive under .base/out (research.md R8).
const restore = { name: "execute", input: { command: "python3 - \"/u/ab_base-starter.zip.b64.txt\" <<'PY'\nbase64.b64decode(…)" }, result: "restored 82 files\n[new or changed in /workspace: app/a.ts, app/b.ts and 18 more. The user cannot see these.]" };
const oldHandOver = { name: "execute", input: { command: "python3 - <<'PY'\nout = f\"/workspace/.base/out/v{int(time.time())}.zip\"" }, result: "/workspace/.base/out/v17.zip 252668\n[new or changed in /workspace: .base/out/v17.zip. The user cannot see these.]" };

describe("what a turn did", () => {
  it("lists the files it wrote or edited under the app, without Base's bookkeeping", () => {
    const turn = readTurn([
      fetchSkills,
      layOut,
      { name: "write_file", input: { file_path: "/workspace/app/app/(app)/page.tsx", content: "x" } },
      { name: "edit_file", input: { file_path: "/workspace/app/messages/en.json", old_string: "a", new_string: "b" } },
      { name: "write_file", input: { file_path: "/workspace/app/.base/deleted", content: "x" } },
      { name: "write_file", input: { file_path: "/tmp/scratch.txt", content: "x" } },
      { name: "write_file", input: { file_path: "/workspace/app/messages/en.json", content: "y" } },
      handOver,
      share("Shared /workspace/.cache/out/app-20261209-051500.zip with the user as artifact 123 (app-20261209-051500.zip); it is displayed to them automatically."),
    ]);
    expect(turn).toEqual({ files: ["app/(app)/page.tsx", "messages/en.json"], otherFiles: false, archive: { artifactId: 123 }, fetchFailed: false, machineDown: false });
  });

  it("reads an older turn's restore and its archive under .base/out", () => {
    const turn = readTurn([
      restore,
      { name: "write_file", input: { file_path: "/workspace/app/app/page.tsx", content: "x" } },
      oldHandOver,
      share("Shared /workspace/.base/out/v17.zip with the user as artifact 7 (v17.zip); it is displayed to them automatically.", "/workspace/.base/out/v17.zip"),
      { name: "execute", input: { command: "rm /workspace/.base/out/v17.zip" }, result: "" },
    ]);
    expect(turn).toEqual({ files: ["app/page.tsx"], otherFiles: false, archive: { artifactId: 7 }, fetchFailed: false, machineDown: false });
  });

  it("says when a command of the agent's own changed other files", () => {
    const changed = { name: "execute", input: { command: "sed -i s/a/b/ app/x.ts" }, result: "\n[new or changed in /workspace: app/x.ts. The user cannot see these.]" };
    const quiet = { name: "execute", input: { command: "ls" }, result: "app\n" };
    expect(readTurn([quiet]).otherFiles).toBe(false);
    expect(readTurn([quiet, changed]).otherFiles).toBe(true);
    expect(readTurn([{ ...changed, result: "[new or changed in /workspace: .base/x and app/.base/deleted. …]" }]).otherFiles).toBe(false);
  });

  it("says when its last fetch of ibl.ai's skills failed or timed out (spec 007 Edge Cases)", () => {
    const failed = { ...fetchSkills, result: "<stderr>fatal: unable to access 'https://github.com/iblai/base/': Could not resolve host: github.com</stderr>\n[Command failed with exit code 128]" };
    const slow = { ...fetchSkills, result: "<stderr>Cloning into '/workspace/.cache/base'...</stderr>\n[Command timed out before completing]" };
    const fetched = { ...fetchSkills, result: "<stderr>Cloning into '/workspace/.cache/base'...</stderr>\n[Command succeeded with exit code 0]" };
    expect(readTurn([failed]).fetchFailed).toBe(true);
    expect(readTurn([slow]).fetchFailed).toBe(true);
    expect(readTurn([failed, fetched]).fetchFailed).toBe(false);
    expect(readTurn([fetched]).fetchFailed).toBe(false);
    // Only the clone is the fetch.
    expect(readTurn([{ name: "execute", input: { command: "ls /workspace/.cache/base" }, result: "[Command failed with exit code 2]" }]).fetchFailed).toBe(false);
    expect(readTurn([{ ...fetchSkills, result: null }]).fetchFailed).toBe(false);
  });

  it("says when the platform reported the agent's machine unavailable (spec 007 Edge Cases)", () => {
    const crashed = {
      ...fetchSkills,
      result: "Error: the virtual machine is currently unavailable (it crashed and could not be restarted for this chat). Proceed without it or try again later. [Command failed with exit code 1]",
    };
    expect(readTurn([crashed])).toMatchObject({ fetchFailed: true, machineDown: true });
    expect(readTurn([{ name: "execute", input: { command: "ls" }, result: crashed.result }]).machineDown).toBe(true);
    expect(readTurn([fetchSkills]).machineDown).toBe(false);
    expect(readTurn([{ name: "execute", input: { command: "cat notes.md" }, result: null }]).machineDown).toBe(false);
  });

  it("names an archive that was too large or not shared, and ignores other shares", () => {
    expect(readTurn([share("Shared /workspace/.cache/out/app.zip — include this link in your answer: [app.zip](https://x)")]).archive).toEqual({
      problem: "tooLarge",
      detail: "Shared /workspace/.cache/out/app.zip — include this link in your answer: [app.zip](https://x)",
    });
    expect(readTurn([share("Could not share /workspace/.cache/out/app.zip: no such file in the workspace")]).archive).toMatchObject({ problem: "notShared" });
    expect(readTurn([{ name: "share_files", input: { paths: ["/workspace/app/notes.md"] }, result: "Shared … as artifact 9" }]).archive).toBeNull();
    expect(readTurn([{ name: "share_files", input: null, result: null }]).archive).toBeNull();
    expect(readTurn([{ name: "write_file", input: { file_path: 7 } }]).files).toEqual([]);
  });

  it("knows an archive a version already holds as an earlier request's (BUILD-27)", () => {
    const versions = [{ artifactId: 7 }, { artifactId: null }];
    expect(heldArchive({ artifactId: 7 }, versions)).toBe(true);
    expect(heldArchive({ artifactId: 8 }, versions)).toBe(false);
    expect(heldArchive({ problem: "notShared", detail: "x" }, versions)).toBe(false);
    expect(heldArchive(null, versions)).toBe(false);
  });

  it("knows a turn that changed the app, or hands over one that did, and shared no archive (BUILD-29–31)", () => {
    const wrote = { name: "write_file", input: { file_path: "/workspace/app/app/page.tsx", content: "x" } };
    const changed = { name: "execute", input: { command: "sed -i s/a/b/ app/x.ts" }, result: "[new or changed in /workspace: app/x.ts. The user cannot see these.]" };
    const carried = { summary: "Added a contact form.", files: ["app/page.tsx"], otherFiles: false };
    expect(unhanded(readTurn([fetchSkills, layOut, wrote]), null)).toBe(true);
    expect(unhanded(readTurn([changed]), null)).toBe(true);
    expect(unhanded(readTurn([fetchSkills, layOut, handOver]), carried)).toBe(true);
    expect(unhanded(readTurn([wrote, share("Shared /workspace/.cache/out/app.zip with the user as artifact 5 (app.zip)")]), null)).toBe(false);
    // A hand-over that failed makes a version that says so.
    expect(unhanded(readTurn([wrote, share("Could not share /workspace/.cache/out/app.zip: no such file in the workspace")]), null)).toBe(false);
    expect(unhanded(readTurn([wrote, share("Shared /workspace/.cache/out/app.zip — include this link in your answer: [app.zip](https://x)")]), carried)).toBe(false);
    expect(unhanded(readTurn([fetchSkills, layOut]), null)).toBe(false);
  });

  it("gives a hand-over's version the change of the request it hands over (BUILD-30)", () => {
    const own = readTurn([{ name: "write_file", input: { file_path: "/workspace/app/b.ts", content: "x" } }]);
    expect(changeOf(own, "**Added** b.", null)).toEqual({ summary: "Added b.", files: ["b.ts"], otherFiles: false });
    const carried = { summary: "Added a and c.", files: ["c.ts", "a.ts"], otherFiles: true };
    expect(changeOf(own, "Handed the app over.", carried)).toEqual({ summary: "Added a and c.", files: ["a.ts", "b.ts", "c.ts"], otherFiles: true });
    const quiet = readTurn([fetchSkills, layOut, handOver]);
    expect(changeOf(quiet, "Handed the app over.", { ...carried, files: ["a.ts", "a.ts"], otherFiles: false })).toEqual({ summary: "Added a and c.", files: ["a.ts"], otherFiles: false });
    expect(changeOf({ ...quiet, otherFiles: true }, "", { ...carried, otherFiles: false }).otherFiles).toBe(true);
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
  // A save reads its record back 3 s later: the fake clock keeps that read out of the next test.
  beforeEach(() => vi.useFakeTimers({ toFake: ["setTimeout"] }));
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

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
