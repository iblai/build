import { describe, expect, it } from "vitest";
import en from "../messages/en.json";
import { DESCRIPTION_MAX } from "../lib/base/names";
import { COVER_PALETTE, filterTemplates, forRole, SUBCATEGORIES, TEMPLATES, type Template } from "../lib/base/templates";

const items = en.Templates.items as Record<string, { name: string; summary: string; brief: string }>;
const text = (t: Template) => `${items[t.id].name} ${items[t.id].summary}`;
const ids = (list: Template[]) => list.map((t) => t.id);

describe("templates Base ships", () => {
  it("has at least eight, one per subcategory, each with copy and a brief that fits a description", () => {
    expect(TEMPLATES.length).toBeGreaterThanOrEqual(8);
    expect(new Set(ids(TEMPLATES)).size).toBe(TEMPLATES.length);
    for (const s of SUBCATEGORIES) expect(TEMPLATES.some((t) => t.subcategories.includes(s))).toBe(true);
    for (const t of TEMPLATES) {
      expect(items[t.id]?.name).toBeTruthy();
      expect(items[t.id]?.summary).toBeTruthy();
      expect(Array.from(items[t.id].brief).length).toBeLessThanOrEqual(DESCRIPTION_MAX);
    }
  });

  it("filters by query over name and summary, category, and any picked subcategory", () => {
    const all = { query: "", category: null, subcategories: [] };
    expect(filterTemplates(TEMPLATES, all, text)).toHaveLength(TEMPLATES.length);
    expect(ids(filterTemplates(TEMPLATES, { ...all, query: "  BLOG " }, text))).toEqual(["blog"]);
    expect(filterTemplates(TEMPLATES, { ...all, category: "apps" }, text).every((t) => t.category === "apps")).toBe(true);
    expect(ids(filterTemplates(TEMPLATES, { ...all, subcategories: ["dashboards"] }, text))).toEqual(["metrics-dashboard", "sales-pipeline"]);
    expect(ids(filterTemplates(TEMPLATES, { ...all, subcategories: ["blog", "events"] }, text))).toEqual(["blog", "event-page"]);
    expect(filterTemplates(TEMPLATES, { ...all, query: "zzz" }, text)).toEqual([]);
  });

  it("puts a role's templates first, keeping the shipped order in each group", () => {
    expect(forRole(TEMPLATES, undefined)).toBe(TEMPLATES);
    const ordered = forRole(TEMPLATES, "operations");
    const split = ordered.findIndex((t) => !t.roles.includes("operations"));
    expect(ordered.slice(0, split).every((t) => t.roles.includes("operations"))).toBe(true);
    expect(ordered.slice(split).some((t) => t.roles.includes("operations"))).toBe(false);
    expect(ordered).toHaveLength(TEMPLATES.length);
  });
});

describe("template covers", () => {
  it("draw each template from BRAND.md's palette, no two alike", () => {
    const seen = new Set<string>();
    for (const t of TEMPLATES) {
      for (const colour of t.cover) expect(COVER_PALETTE).toContain(colour);
      expect(t.cover[0]).not.toBe(t.cover[1]);
      seen.add(t.cover.join(">"));
    }
    expect(seen.size).toBe(TEMPLATES.length);
  });
});
