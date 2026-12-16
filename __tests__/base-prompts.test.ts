import { execFileSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  ARCHIVE_CAP,
  CONTINUE_REQUEST,
  HAND_OVER_DIR,
  HAND_OVER_REQUEST,
  MACHINE_CHECK,
  SKILLS_DIR,
  SKILLS_REPO,
  SKILL_TEXT,
  STARTER_DIR,
  fixRequest,
  machineCheckRequest,
  systemPrompt,
} from "../lib/base/prompts";

// The folders the platform never keeps (iblai-dm-pro services/sandbox/manager.py, _SYNC_EXCLUDED_DIRS).
const NEVER_KEPT = [".venv", "venv", "node_modules", "__pycache__", ".git", ".cache", "site-packages"];
const asideOf = (prompt: string) => /src, app, aside = "[^"]+", "\/workspace\/app", "([^"]+)"/.exec(prompt)?.[1] ?? "";
const put = (root: string, files: Record<string, string>) => {
  for (const [rel, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, rel)), { recursive: true });
    writeFileSync(join(root, rel), text);
  }
};
const read = (root: string, rel: string) => readFileSync(join(root, rel), "utf8");
/** The lay-out on `dir`'s starter/ and app/; `root` stands for an app that came back owned by root, as on every request after the first. */
function layOut(dir: string, root: boolean): string {
  const prompt = systemPrompt("acme", "base-builder-1a2b3c4d");
  const script = /python3 - <<'PY'\n(import hashlib, json, os, shutil[\s\S]*?)\nPY/.exec(prompt)?.[1];
  expect(script).toBeTruthy();
  const run = script!
    .replace(JSON.stringify(STARTER_DIR), JSON.stringify(join(dir, "starter")))
    .replace('"/workspace/app"', JSON.stringify(join(dir, "app")))
    .replace(JSON.stringify(asideOf(prompt)), JSON.stringify(join(dir, basename(asideOf(prompt)))));
  return execFileSync("python3", ["-"], { input: root ? run.replace("os.getuid()", "-1") : run }).toString();
}

describe("the agent's instructions", () => {
  it("pin the app to the platform and carry every step of a request", () => {
    const prompt = systemPrompt("acme", "base-builder-1a2b3c4d");
    expect(prompt).toContain('ibl.ai platform "acme"');
    expect(prompt).toContain("NEXT_PUBLIC_MAIN_TENANT_KEY=acme");
    expect(prompt).toContain('"base-builder-1a2b3c4d" skill');
    expect(prompt).toContain(`starts with "${MACHINE_CHECK}"`);
    // The platform cuts a system prompt at its first "\nConsider".
    expect(prompt).not.toContain("\nConsider");
    // It also turns every brace into a parenthesis (iblai-dm-pro utils.py replace_braces), which breaks Python.
    expect(prompt).not.toMatch(/[{}]/);
    expect(machineCheckRequest("x1")).toMatch(/^Base's machine check: /);
    expect(machineCheckRequest("x1")).toContain(SKILLS_REPO);
    expect(machineCheckRequest("x1")).toContain("echo base-machine-x1 skills=");
    expect(prompt).toContain(String(ARCHIVE_CAP));
    for (const step of ["Fetch ibl.ai's skills", "Lay out the app", "Read the skills", "write_file and edit_file only", "share_files", "End with what you built"])
      expect(prompt).toContain(step);
    // Kept files come back owned by root (research.md R-B11): the app is renamed within /workspace, the one move
    // the machine allows, to a folder the platform never keeps and the clone does not live in (research.md R8).
    expect(prompt).toContain("os.rename(app, aside)");
    expect(dirname(asideOf(prompt))).toBe("/workspace");
    expect(NEVER_KEPT).toContain(basename(asideOf(prompt)));
    expect(`${SKILLS_DIR}/`.startsWith(`${asideOf(prompt)}/`)).toBe(false);
    expect(prompt).toContain("edit_file cannot change a file you created with write_file");
    // The platform keeps at most 20 of a command's files (research.md R9).
    expect(prompt).toContain("What you change under /workspace/app with write_file or edit_file is kept for the next request; what a command writes may not be.");
    expect(prompt).not.toContain("nothing else is");
    expect(SKILL_TEXT).toContain("messages/en.json");
    expect(prompt).not.toContain("base-starter.zip.b64.txt");
    expect(SKILL_TEXT).not.toContain("base-starter.zip.b64.txt");
    // A new archive name every request, built without braces, shared by the path the command prints (BUILD-23, BUILD-26).
    // Never kept, so no root-owned copy of the last one blocks it (research.md R8).
    expect(HAND_OVER_DIR.split("/").some((part) => NEVER_KEPT.includes(part))).toBe(true);
    expect(prompt).toContain(`out = "${HAND_OVER_DIR}/app-" + time.strftime("%Y%m%d-%H%M%S", time.gmtime()) + ".zip"`);
    expect(prompt).toContain("then call share_files with the path it prints.");
    expect(prompt).toContain("Never call delete");
    expect(prompt).not.toMatch(/time\.time|out\/v\{/);
  });

  it("hand over an archive that leaves out every path in .base/deleted", () => {
    const prompt = systemPrompt("acme", "base-builder-1a2b3c4d");
    const script = /python3 - <<'PY'\n(import os, time, zipfile[\s\S]*?)\nPY/.exec(prompt)?.[1];
    expect(script).toBeTruthy();
    const dir = mkdtempSync(join(tmpdir(), "base-handover-"));
    const app = join(dir, "app");
    for (const rel of ["app/page.tsx", "app/api/admin/agents/route.ts", "app/api/html-preview/route.ts", "lib/iblai/platform.ts", "node_modules/x/index.js"]) {
      mkdirSync(join(app, rel, ".."), { recursive: true });
      writeFileSync(join(app, rel), "x");
    }
    mkdirSync(join(app, ".base"), { recursive: true });
    writeFileSync(join(app, ".base/deleted"), "app/api/admin/\nlib/iblai/platform.ts\n");
    const input = script!.replace('"/workspace/app"', JSON.stringify(app)).replace(`"${HAND_OVER_DIR}/app-"`, JSON.stringify(join(dir, "out/app-")));
    // It prints the path to share, a new name each request (BUILD-26), and the size.
    const [out, size] = execFileSync("python3", ["-"], { input }).toString().trim().split(" ");
    expect(basename(out)).toMatch(/^app-\d{8}-\d{6}\.zip$/);
    expect(Number(size)).toBeGreaterThan(0);
    const names = execFileSync("python3", ["-c", "import sys, zipfile; print('\\n'.join(sorted(zipfile.ZipFile(sys.argv[1]).namelist())))", out]).toString().trim().split("\n");
    expect(names).toEqual([".base/deleted", "app/api/html-preview/route.ts", "app/page.tsx"]);
  });

  it("lay the starter under the kept files of a project with no record of its starters: kept files win, deletions hold", () => {
    const dir = mkdtempSync(join(tmpdir(), "base-layout-"));
    const [src, app, aside] = [join(dir, "starter"), join(dir, "app"), join(dir, "node_modules")];
    put(src, { "package.json": "starter", "app/page.tsx": "starter", "app/api/admin/agents/route.ts": "starter", "README.md": "starter", "e2e/a.spec.ts": "starter" });
    // A project started before the record (SEED-11): every kept file is the project's.
    put(app, { "app/page.tsx": "kept", "components/crm.tsx": "kept", ".base/deleted": "app/api/admin/\n" });
    expect(layOut(dir, true)).toBe("laid out the starter under 3 kept files; 0 unchanged starter copies superseded\n");
    expect([read(app, "package.json"), read(app, "app/page.tsx"), read(app, "components/crm.tsx")]).toEqual(["starter", "kept", "kept"]);
    for (const gone of ["app/api/admin", "README.md", "e2e"]) expect(existsSync(join(app, gone))).toBe(false);
    expect(read(aside, "app/page.tsx")).toBe("kept");
    expect(Object.keys(JSON.parse(read(app, ".base/starter.json"))).sort()).toEqual(["README.md", "app/api/admin/agents/route.ts", "app/page.tsx", "e2e/a.spec.ts", "package.json"]);
  });

  it("refuse to lay out the app when the skills' starter was not fetched, leaving the kept files in place", () => {
    const dir = mkdtempSync(join(tmpdir(), "base-layout-"));
    const app = join(dir, "app");
    put(app, { "app/page.tsx": "kept" });
    let error = "";
    try {
      layOut(dir, true);
    } catch (e) {
      error = String((e as { stderr?: Buffer }).stderr ?? e);
    }
    expect(error).toContain("the skills' starter is missing: fetch ibl.ai's skills first");
    expect(read(app, "app/page.tsx")).toBe("kept");
    expect(existsSync(join(dir, "node_modules"))).toBe(false);
  });

  it("put the kept app back when the lay-out fails after setting it aside, so the platform never reads its files as removed", () => {
    const dir = mkdtempSync(join(tmpdir(), "base-layout-"));
    const [src, app] = [join(dir, "starter"), join(dir, "app")];
    put(src, { "package.json": "starter", "locked.txt": "starter" });
    chmodSync(join(src, "locked.txt"), 0o000);
    // An unreadable record reads as none: every kept file wins.
    put(app, { "app/page.tsx": "kept", ".base/starter.json": "{not json" });
    expect(() => layOut(dir, true)).toThrow(/Permission denied/);
    expect(read(app, "app/page.tsx")).toBe("kept");
    expect(existsSync(join(dir, "node_modules"))).toBe(false);
    chmodSync(join(src, "locked.txt"), 0o644);
    expect(layOut(dir, true)).toBe("laid out the starter under 1 kept files; 0 unchanged starter copies superseded\n");
  });

  it("refresh the starter's files a project never changed from the starter fetched now, and keep every file it changed (research.md R9)", () => {
    const dir = mkdtempSync(join(tmpdir(), "base-layout-"));
    const [src, app] = [join(dir, "starter"), join(dir, "app")];
    const starter = (files: Record<string, string>) => {
      rmSync(src, { recursive: true, force: true });
      put(src, files);
    };
    // The first request lays out the whole starter and records it.
    starter({ "package.json": "v1", "app/page.tsx": "v1", "lib/old.ts": "v1", "components/ui.tsx": "v1" });
    expect(layOut(dir, false)).toBe("laid out the starter under 0 kept files; 0 unchanged starter copies superseded\n");
    // The platform keeps the agent's changes and some of the lay-out's copies, the record among them.
    put(app, { "app/page.tsx": "mine", "components/crm.tsx": "mine" });
    rmSync(join(app, "components/ui.tsx"));
    // Upstream, the starter changes and drops a file.
    starter({ "package.json": "v2", "app/page.tsx": "v2", "components/ui.tsx": "v2", "components/new.tsx": "v2" });
    expect(layOut(dir, true)).toBe("laid out the starter under 2 kept files; 2 unchanged starter copies superseded\n");
    expect(["package.json", "app/page.tsx", "components/crm.tsx", "components/ui.tsx", "components/new.tsx"].map((rel) => read(app, rel))).toEqual(["v2", "mine", "mine", "v2", "v2"]);
    expect(existsSync(join(app, "lib/old.ts"))).toBe(false);
    // A copy two starters old, kept from a request whose record was not, is still the starter's.
    put(app, { "package.json": "v1" });
    starter({ "package.json": "v3", "app/page.tsx": "v3", "components/ui.tsx": "v2", "components/new.tsx": "v2" });
    expect(layOut(dir, true)).toBe("laid out the starter under 2 kept files; 3 unchanged starter copies superseded\n");
    expect(["package.json", "app/page.tsx", "components/ui.tsx"].map((rel) => read(app, rel))).toEqual(["v3", "mine", "v2"]);
    // The record sorts before the starter's own files, so it is among the 20 the platform keeps of a command (research.md R9).
    expect([".env.example", ".gitignore", ".oxlintrc.json", "AGENTS.md", "app/page.tsx", ".base/starter.json"].sort()[0]).toBe(".base/starter.json");
  });

  it("fetch ibl.ai's base skills and lay their starter under the kept files (contracts/agent-instructions.md)", () => {
    const prompt = systemPrompt("acme", "base-builder-1a2b3c4d");
    expect(SKILLS_REPO).toBe("https://github.com/iblai/base");
    expect(SKILLS_DIR).toBe("/workspace/.cache/base");
    expect(STARTER_DIR).toBe(`${SKILLS_DIR}/skills/start/iblai-vibe-ops-init/assets/vibe-starter`);
    expect(prompt).toContain(`rm -rf ${SKILLS_DIR}`);
    expect(prompt).toContain(`git clone --depth 1 --filter=blob:none --sparse ${SKILLS_REPO} ${SKILLS_DIR}`);
    expect(prompt).toContain("sparse-checkout set --no-cone '/skills/*/*/SKILL.md' '/skills/*/*/references/' '/skills/start/iblai-vibe-ops-init/assets/vibe-starter/'");
    expect(prompt).toContain("I could not fetch ibl.ai's skills");
    expect(prompt).toContain(`${SKILLS_DIR}/skills/start/iblai-vibe-ops-init/SKILL.md`);
    // Changed files win, deletions hold, and what hosting never uses goes.
    expect(prompt).toContain("not os.path.exists(dst)");
    expect(prompt).toContain('record = ".base/starter.json"');
    expect(prompt).toContain(".base/deleted");
    for (const gone of ["__tests__", "e2e", "vitest.config.ts", ".claude", ".codex", ".cursor", ".mcp.json", "opencode.json", "AGENTS.md", "CLAUDE.md", "README.md", "iblai.env.example"])
      expect(prompt).toContain(`"${gone}"`);
    for (const rule of ["take its recommended answer", "Never install, build or run the app", "Never write a token, key or password", "only to fetch ibl.ai's skills"])
      expect(prompt).toContain(rule);
  });

  it("keep Base's own rules in the skill: the token-free admin calls on the pinned platform", () => {
    expect(SKILL_TEXT).toContain(".env.production");
    expect(SKILL_TEXT).toContain("app/api/admin/");
    expect(SKILL_TEXT).toContain("lib/iblai/platform.ts");
    expect(SKILL_TEXT).toContain("/api/search/orgs/{org}/users/{user}/mentors/");
    expect(SKILL_TEXT).toContain("/api/ai-mentor/orgs/{org}/users/{user}/mentor-with-settings/");
    expect(SKILL_TEXT).toContain("/api/core/users/platform-metadata/");
    expect(SKILL_TEXT).toContain("app/api/html-preview");
    expect(SKILL_TEXT).toContain("iblai-vibe-");
  });

  it("ask the agent to fix a failed version with the build's own lines, or to carry on", () => {
    expect(fixRequest(3, "the build failed", "  Type error: x\n")).toBe(
      "Version 3 did not build on hosting: the build failed\n\nThe build's last lines:\n\nType error: x\n\nFix the cause in the app's files, then hand the app over again.",
    );
    expect(fixRequest(2, "it took longer than 15 minutes", " ")).toBe(
      "Version 2 did not build on hosting: it took longer than 15 minutes\n\nFix the cause in the app's files, then hand the app over again.",
    );
    expect(CONTINUE_REQUEST).toMatch(/carry on/i);
  });

  it("ask for the hand-over alone when a request changed the app and shared nothing (BUILD-30)", () => {
    // Sent as a chat message, so the platform's brace rewrite would reach it too.
    expect(HAND_OVER_REQUEST).not.toMatch(/[{}]/);
    expect(HAND_OVER_REQUEST).toContain("share_files");
    expect(HAND_OVER_REQUEST).toMatch(/steps 1 and 2/);
    expect(HAND_OVER_REQUEST).toMatch(/step 5/);
    expect(HAND_OVER_REQUEST).not.toBe(CONTINUE_REQUEST);
  });
});
