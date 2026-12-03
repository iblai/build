import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { inflateRawSync } from "node:zlib";
import { afterEach, describe, expect, it } from "vitest";
import { CAP, listFiles, zipDir } from "../scripts/pack-starter.mjs";

/** Reads a zip back through its central directory, the way unzip does. */
function unzip(zip: Buffer) {
  const end = zip.length - 22;
  expect(zip.readUInt32LE(end)).toBe(0x06054b50);
  const count = zip.readUInt16LE(end + 10);
  let at = zip.readUInt32LE(end + 16);
  const out: Record<string, string> = {};
  for (let i = 0; i < count; i++) {
    expect(zip.readUInt32LE(at)).toBe(0x02014b50);
    const size = zip.readUInt32LE(at + 20);
    const nameLength = zip.readUInt16LE(at + 28);
    const local = zip.readUInt32LE(at + 42);
    const name = zip.toString("utf8", at + 46, at + 46 + nameLength);
    expect(zip.readUInt32LE(local)).toBe(0x04034b50);
    const start = local + 30 + zip.readUInt16LE(local + 26);
    out[name] = inflateRawSync(zip.subarray(start, start + size)).toString("utf8");
    at += 46 + nameLength;
  }
  return out;
}

describe("pack-starter", () => {
  let dir = "";
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  it("zips every app file under the folder, nested and dotted, and reads back the same", () => {
    dir = mkdtempSync(join(tmpdir(), "pack-"));
    mkdirSync(join(dir, "app", "é"), { recursive: true });
    writeFileSync(join(dir, ".env.example"), "A=1\n");
    writeFileSync(join(dir, "app", "page.tsx"), "export default 1;\n".repeat(200));
    writeFileSync(join(dir, "app", "é", "x.ts"), "");
    mkdirSync(join(dir, "node_modules", "a"), { recursive: true });
    writeFileSync(join(dir, "node_modules", "a", "i.js"), "");
    mkdirSync(join(dir, ".next"));
    writeFileSync(join(dir, ".next", "b"), "");
    writeFileSync(join(dir, "tsconfig.tsbuildinfo"), "");

    expect(listFiles(dir)).toEqual([".env.example", "app/page.tsx", "app/é/x.ts"]);
    const zip = zipDir(dir);
    expect(unzip(zip)).toEqual({
      ".env.example": "A=1\n",
      "app/page.tsx": "export default 1;\n".repeat(200),
      "app/é/x.ts": "",
    });
    expect(zipDir(dir).equals(zip)).toBe(true);
  });

  it("packs the real starter under the version archive's cap", () => {
    const zip = zipDir(join(__dirname, "..", "starter"));
    expect(zip.length).toBeLessThan(CAP);
    expect(Object.keys(unzip(zip))).toContain("app/layout.tsx");
  });
});
