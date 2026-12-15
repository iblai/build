import { afterEach, describe, expect, it, vi } from "vitest";
import { latestOnly, searchProjects } from "../lib/base/search";
import { fakePlatform } from "./fake-platform";

afterEach(() => vi.unstubAllGlobals());

const row = (id: number, agent: string) => ({ id, name: `p${id}`, description: "", mentors: [{ unique_id: agent }] });

describe("project search", () => {
  it("asks the platform's search and keeps Base's projects", async () => {
    const calls = fakePlatform([["GET", /\/projects\/\?/, () => ({ body: { results: [row(1, "base"), row(2, "other"), { id: 3, name: "x" }] } })]]);
    const found = await searchProjects("acme", "base", "yoga studio");
    expect(found.rows.map((r) => r.id)).toEqual([1]);
    expect(found.more).toBe(false);
    const url = new URL(calls[0].url);
    expect(url.pathname).toMatch(/\/api\/ai-mentor\/orgs\/acme\/projects\/$/);
    expect(url.searchParams.get("search")).toBe("yoga studio");
    expect(url.searchParams.get("shared")).toBe("true");
  });

  it("shows the first matches and says when more match (FIND-06)", async () => {
    const many = Array.from({ length: 25 }, (_, i) => row(i + 1, "base"));
    fakePlatform([["GET", /\/projects\/\?/, () => ({ body: { next: null, results: many } })]]);
    const cut = await searchProjects("acme", "base", "crm");
    expect([cut.rows.length, cut.rows[19].id, cut.more]).toEqual([20, 20, true]);
    // The platform's own next page counts too, whatever of this one was Base's.
    fakePlatform([["GET", /\/projects\/\?/, () => ({ body: { next: "more", results: [row(1, "base"), row(2, "other")] } })]]);
    expect(await searchProjects("acme", "base", "crm")).toMatchObject({ rows: [{ id: 1 }], more: true });
  });

  it("fails loudly, never as no match", async () => {
    fakePlatform([["GET", /\/projects\//, () => ({ status: 500, body: {} })]]);
    await expect(searchProjects("acme", "base", "x")).rejects.toThrow(/./);
  });

  it("shows only the latest of overlapping answers", () => {
    const tickets = latestOnly();
    const first = tickets.take();
    const second = tickets.take();
    expect(tickets.isLatest(first)).toBe(false);
    expect(tickets.isLatest(second)).toBe(true);
  });
});
