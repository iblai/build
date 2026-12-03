import { describe, it, expect } from "vitest";
import fs from "node:fs";
import { LOCALE } from "../i18n/config";
import en from "../messages/en.json";

/** Constitution VIII: one English catalog, its copy plain and typographic. */
const values = (o: object): string[] =>
  Object.values(o).flatMap((v) => (typeof v === "object" ? values(v) : [String(v)]));

describe("English only", () => {
  it("ships one catalog, en.json", () => {
    expect(LOCALE).toBe("en");
    expect(fs.readdirSync(new URL("../messages", import.meta.url))).toEqual(["en.json"]);
  });

  it("has no empty value, no ASCII apostrophe and no three-dot ellipsis", () => {
    for (const v of values(en)) {
      expect(v.trim()).not.toBe("");
      expect(v).not.toMatch(/'|\.\.\./);
    }
  });
});
