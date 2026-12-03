import { afterEach, describe, expect, it, vi } from "vitest";
import { createProject, detailOf, getProject, listProjects, readRecords, saveDetail, type ProjectDetail } from "../lib/base/projects";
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
  afterEach(() => vi.unstubAllGlobals());

  it("creates the session, then the index named after the description, then the detail", async () => {
    const calls = fakePlatform([
      ["POST", /\/users\/ada\/sessions\/$/, () => ({ body: { session_id: "s-1" } })],
      ["POST", /\/users\/ada\/projects\/$/, ({ body }) => ({ status: 201, body: row(7, (body as { name: string }).name) })],
      ["PATCH", /platform-metadata\/\?platform_key=acme$/, keepReordered],
    ]);
    const { row: created, detail } = await createProject("acme", "ada", "agent-1", "a CRM for my bakery", ["A CRM for my bakery"]);

    expect(created.name).toBe("A CRM for my bakery 2");
    expect(calls[0].body).toEqual({ mentor: "agent-1", capability_subagents: false });
    expect(calls[1].body).toEqual({ name: "A CRM for my bakery 2", description: "a CRM for my bakery", shared: true, mentors_to_add: ["agent-1"] });
    expect(detail).toEqual({
      sessionId: "s-1",
      slug: "a-crm-for-my-bakery-2-7",
      preview: null,
      published: null,
      latestVersion: 0,
      latestReadyVersion: null,
      request: null,
    });
    expect(calls[2].body).toEqual({ metadata: { "base:project:7": detail } });
  });

  it("takes the next name when another tab took this one, and gives up after three", async () => {
    let refusals = 1;
    const calls = fakePlatform([
      ["POST", /\/sessions\/$/, () => ({ body: { session_id: "s-1" } })],
      ["POST", /\/projects\/$/, ({ body }) =>
        refusals-- > 0
          ? { status: 400, body: { name: ["A project with this name already exists in this platform."] } }
          : { status: 201, body: row(8, (body as { name: string }).name) }],
      ["PATCH", /platform-metadata/, keepReordered],
    ]);
    await createProject("acme", "ada", "agent-1", "Shop", []);
    expect(calls.filter((c) => c.url.endsWith("/projects/")).map((c) => (c.body as { name: string }).name)).toEqual(["Shop", "Shop 2"]);

    refusals = 5;
    await expect(createProject("acme", "ada", "agent-1", "Shop", [])).rejects.toMatchObject({ status: 400 });
    fakePlatform([
      ["POST", /\/sessions\/$/, () => ({ body: { session_id: "s-1" } })],
      ["POST", /\/projects\/$/, () => ({ status: 403, body: {} })],
    ]);
    await expect(createProject("acme", "ada", "agent-1", "Shop", [])).rejects.toMatchObject({ status: 403 });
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
});
