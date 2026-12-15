import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createProject, detailOf, getProject, listProjects, readRecords, saveDetail, touchProject, type ProjectDetail } from "../lib/base/projects";
import { fakePlatform, type Call } from "./fake-platform";

const row = (id: number, name: string, agents: string[] = ["agent-1"]) => ({
  id,
  name,
  description: "d",
  shared: true,
  owner_username: "ada",
  created_at: "2026-12-03T10:00:00Z",
  updated_at: "2026-12-03T10:00:00Z",
  mentors: agents.map((unique_id) => ({ unique_id })),
});

/** The platform keeps metadata with its own key order. */
const keepReordered = ({ body }: Call) => {
  const metadata = (body as { metadata: Record<string, Record<string, unknown>> }).metadata;
  const reordered = Object.fromEntries(
    Object.entries(metadata).map(([k, v]) => [k, v && typeof v === "object" ? Object.fromEntries(Object.entries(v).reverse()) : v]),
  );
  return { body: { metadata: reordered } };
};

describe("projects", () => {
  // A save reads its record back 3 s later: the fake clock keeps that read out of the next test.
  beforeEach(() => vi.useFakeTimers({ toFake: ["setTimeout"] }));
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("creates the session, then the index named after the description, then the detail", async () => {
    const calls = fakePlatform([
      ["POST", /\/users\/ada\/sessions\/$/, () => ({ body: { session_id: "s-1" } })],
      ["POST", /\/users\/ada\/projects\/$/, ({ body }) => ({ status: 201, body: row(7, (body as { name: string }).name) })],
      ["PATCH", /platform-metadata\/\?platform_key=acme$/, keepReordered],
    ]);
    const { row: created, detail } = await createProject("acme", "ada", "agent-1", "a CRM for my bakery");

    expect(created.name).toBe("A CRM for my bakery");
    expect(calls[0].body).toEqual({ mentor: "agent-1", capability_subagents: false });
    expect(calls[1].body).toEqual({ name: "A CRM for my bakery", description: "a CRM for my bakery", shared: true, mentors_to_add: ["agent-1"] });
    expect(detail).toEqual({
      sessionId: "s-1",
      slug: "a-crm-for-my-bakery-7",
      preview: null,
      published: null,
      latestVersion: 0,
      latestReadyVersion: null,
      request: null,
    });
    expect(calls[2].body).toEqual({ metadata: { "base:project:7": detail } });
  });

  const exists = { status: 400, body: { name: ["A project with this name already exists in this platform."] } };
  const posted = (calls: Call[]) => calls.filter((c) => c.method === "POST" && c.url.endsWith("/projects/")).map((c) => (c.body as { name: string }).name);

  it("reads the owner's names when the platform refuses one, every page, and takes the next free number (SEED-05)", async () => {
    const owned = new Set(["A blog", "A blog 2", "A blog 3"]);
    const calls = fakePlatform([
      ["POST", /\/sessions\/$/, () => ({ body: { session_id: "s-1" } })],
      ["POST", /\/users\/ada\/projects\/$/, ({ body }) => {
        const { name } = body as { name: string };
        return owned.has(name) ? exists : { status: 201, body: row(9, name) };
      }],
      ["GET", /\/users\/ada\/projects\/\?search=/, ({ url }) =>
        url.endsWith("&offset=0")
          ? { body: { count: 4, next: "page 2", previous: null, results: [row(1, "A blog"), row(3, "A blog 3")] } }
          : { body: { count: 4, next: null, previous: "page 1", results: [row(2, "A blog 2"), row(4, "A blog about cats")] } }],
      ["PATCH", /platform-metadata/, keepReordered],
    ]);
    const { row: created } = await createProject("acme", "ada", "agent-1", "a blog.");

    expect(created.name).toBe("A blog 4");
    expect(posted(calls)).toEqual(["A blog", "A blog 4"]);
    expect(calls.filter((c) => c.method === "GET").map((c) => c.url.split("/api/ai-mentor")[1])).toEqual([
      "/orgs/acme/users/ada/projects/?search=A%20blog&limit=100&offset=0",
      "/orgs/acme/users/ada/projects/?search=A%20blog&limit=100&offset=100",
    ]);
  });

  it("names a template's project after the template, keeping its brief as the description (TPL-07)", async () => {
    const calls = fakePlatform([
      ["POST", /\/sessions\/$/, () => ({ body: { session_id: "s-1" } })],
      ["POST", /\/users\/ada\/projects\/$/, ({ body }) => ({ status: 201, body: row(9, (body as { name: string }).name) })],
      ["PATCH", /platform-metadata/, keepReordered],
    ]);
    const brief = "A blog. A home page listing posts newest first, each with a title, a date and a summary.";
    const { row: created } = await createProject("acme", "ada", "agent-1", brief, " Blog ");
    expect(created.name).toBe("Blog");
    expect(calls.find((c) => c.method === "POST" && c.url.endsWith("/projects/"))?.body).toMatchObject({ name: "Blog", description: brief });
    // No name given: the description's first words, as before.
    expect((await createProject("acme", "ada", "agent-1", brief, "")).row.name).toBe("A blog. A home page listing posts newest first, each with a…");
  });

  it("takes the next name when another tab took this one, gives up after three, and fails loudly when the names can't be read", async () => {
    let refusals = 1;
    const calls = fakePlatform([
      ["POST", /\/sessions\/$/, () => ({ body: { session_id: "s-1" } })],
      ["POST", /\/projects\/$/, ({ body }) => (refusals-- > 0 ? exists : { status: 201, body: row(8, (body as { name: string }).name) })],
      // The other tab's project isn't listed yet.
      ["GET", /\/projects\/\?search=/, () => ({ body: { count: 0, next: null, previous: null, results: [] } })],
      ["PATCH", /platform-metadata/, keepReordered],
    ]);
    await createProject("acme", "ada", "agent-1", "Shop");
    expect(posted(calls)).toEqual(["Shop", "Shop 2"]);

    refusals = 5;
    calls.length = 0;
    await expect(createProject("acme", "ada", "agent-1", "Shop")).rejects.toMatchObject({ status: 400 });
    expect(posted(calls)).toEqual(["Shop", "Shop 2", "Shop 3"]);

    fakePlatform([
      ["POST", /\/sessions\/$/, () => ({ body: { session_id: "s-1" } })],
      ["POST", /\/projects\/$/, () => ({ status: 403, body: {} })],
    ]);
    await expect(createProject("acme", "ada", "agent-1", "Shop")).rejects.toMatchObject({ status: 403 });

    fakePlatform([
      ["POST", /\/sessions\/$/, () => ({ body: { session_id: "s-1" } })],
      ["POST", /\/projects\/$/, () => exists],
      ["GET", /\/projects\/\?search=/, () => ({ status: 500, body: {} })],
    ]);
    await expect(createProject("acme", "ada", "agent-1", "Shop")).rejects.toMatchObject({ status: 500 });
  });

  it("fails loudly when the platform did not keep the detail", async () => {
    fakePlatform([["PATCH", /platform-metadata/, () => ({ body: { metadata: {} } })]]);
    const detail = { sessionId: "s" } as ProjectDetail;
    await expect(saveDetail("acme", 7, detail)).rejects.toMatchObject({ body: "the platform did not keep base:project:7" });
  });

  it("lists Base's projects only, most recently changed first, a page at a time", async () => {
    const calls = fakePlatform([
      ["GET", /\/orgs\/acme\/projects\/\?/, () => ({ body: { count: 3, next: "n", previous: null, results: [row(1, "A"), row(2, "B", ["other"]), { ...row(3, "C"), mentors: undefined }] } })],
      ["GET", /\/orgs\/acme\/projects\/9\/$/, () => ({ body: row(9, "Nine") })],
    ]);
    const page = await listProjects("acme", "agent-1", 100);
    expect(page).toEqual({ rows: [row(1, "A")], count: 3, more: true });
    expect(calls[0].url).toContain("/orgs/acme/projects/?shared=true&ordering=-updated_at&limit=100&offset=100");
    // One builder's projects are the platform's to pick (FIND-05).
    await listProjects("acme", "agent-1", 0, 20, "ada lovelace");
    expect(calls[1].url).toMatch(/limit=20&offset=0&username=ada%20lovelace$/);
    expect((await getProject("acme", 9)).name).toBe("Nine");
  });

  it("reads the owner's records, another admin's by name, and finds a project's detail in them", async () => {
    const calls = fakePlatform([["GET", /platform-metadata/, () => ({ body: { metadata: { "base:project:7": { sessionId: "s" }, "base:project:8": "x" } } })]]);
    const mine = await readRecords("acme", "ada", "ada");
    await readRecords("acme", "ada", "bo");
    expect(calls.map((c) => c.url.split("?")[1])).toEqual(["platform_key=acme", "platform_key=acme&username=ada"]);
    expect(detailOf(mine, 7)).toEqual({ sessionId: "s" });
    expect(detailOf(mine, 8)).toBeNull();
    expect(detailOf(mine, 9)).toBeNull();
  });

  it("touches the project's row, which moves it to the top of the list, and fails loudly when refused (PROJ-15)", async () => {
    const calls = fakePlatform([["PATCH", /\/orgs\/acme\/users\/ada\/projects\/7\/$/, () => ({ body: row(7, "Seven") })]]);
    await touchProject("acme", "ada", 7);
    expect(calls).toEqual([{ method: "PATCH", url: expect.stringContaining("/orgs/acme/users/ada/projects/7/"), body: {} }]);
    fakePlatform([["PATCH", /\/projects\/7\/$/, () => ({ status: 403, body: { detail: "You can only update your own projects." } })]]);
    await expect(touchProject("acme", "ada", 7)).rejects.toMatchObject({ kind: "forbidden" });
  });
});
