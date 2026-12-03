import { describe, expect, it } from "vitest";
import {
  ARCHIVE_CAP,
  CONTINUE_REQUEST,
  MACHINE_CHECK,
  SKILL_TEXT,
  STARTER_UPLOAD,
  fixRequest,
  machineCheckRequest,
  systemPrompt,
} from "../lib/base/prompts";

describe("the agent's instructions", () => {
  it("pin the app to the platform and carry every step of a request", () => {
    const prompt = systemPrompt("acme", "base-builder-1a2b3c4d");
    expect(prompt).toContain('ibl.ai platform "acme"');
    expect(prompt).toContain("NEXT_PUBLIC_MAIN_TENANT_KEY=acme");
    expect(prompt).toContain(STARTER_UPLOAD);
    expect(prompt).toContain('"base-builder-1a2b3c4d" skill');
    expect(prompt).toContain(`starts with "${MACHINE_CHECK}"`);
    // The platform cuts a system prompt at its first "\nConsider".
    expect(prompt).not.toContain("\nConsider");
    expect(machineCheckRequest("x1")).toBe(
      "Base's machine check: run `echo base-machine-x1` with the execute tool, then reply with its output and nothing else.",
    );
    expect(prompt).toContain(String(ARCHIVE_CAP));
    for (const step of ["Restore the app", "write_file and edit_file only", "share_files", "End with what you built"])
      expect(prompt).toContain(step);
    // Kept files come back owned by root (research.md R-B11): the restore rebuilds the app as the agent's own.
    expect(prompt).toContain('os.rename(app, aside)');
    expect(prompt).toContain("edit_file cannot change a file you created with write_file");
    expect(SKILL_TEXT).toContain("messages/en.json");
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
});
