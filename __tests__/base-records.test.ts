import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readRecords, RECHECK_MS, REWRITES, saveRecord, watchLost } from "../lib/base/projects";
import { fakePlatform } from "./fake-platform";

type Row = Record<string, unknown>;
type Reply = { status?: number; body?: unknown };
type OnLost = (problem: unknown) => void;

const ok = (row: Row): Reply => ({ body: { metadata: row } });

/** The owner's row on `acme`: a PATCH merges into it, a GET answers `read` of a copy. */
function platform(read: (row: Row) => Reply | Promise<Reply> = ok) {
  const row: Row = {};
  const calls = fakePlatform([
    [
      "PATCH",
      /platform-metadata\/\?platform_key=acme$/,
      ({ body }) => {
        Object.assign(row, (body as { metadata: Row }).metadata);
        return ok({ ...row });
      },
    ],
    ["GET", /platform-metadata\/\?platform_key=acme$/, () => read({ ...row })],
  ]);
  return {
    row,
    writes: () => calls.filter((c) => c.method === "PATCH"),
    reads: () => calls.filter((c) => c.method === "GET"),
  };
}

/** Lets the calls under way finish: the fake clock fakes only `setTimeout`. */
const settle = async () => {
  for (let i = 0; i < 20; i++) await new Promise((resolve) => setImmediate(resolve));
};

/** The moment a record is read back. */
const later = async () => {
  await vi.advanceTimersByTimeAsync(RECHECK_MS);
  await settle();
};

/** Starts writes of `a` and `b` while the platform holds `a`'s: how many reached it meanwhile, and in what order all did. */
async function twoWrites(a: string, b: string) {
  let release: () => void = () => {};
  const held = new Promise<void>((resolve) => {
    release = () => resolve();
  });
  const calls = fakePlatform([
    [
      "PATCH",
      /platform-metadata/,
      async ({ body }) => {
        if (a in (body as { metadata: Row }).metadata) await held;
        return { body };
      },
    ],
  ]);
  const writes = [saveRecord("acme", a, { slug: "a" }), saveRecord("acme", b, { slug: "b" })];
  await settle();
  const reached = calls.length;
  release();
  await Promise.all(writes);
  return { reached, order: calls.map((c) => Object.keys((c.body as { metadata: Row }).metadata)[0]) };
}

describe("a record read back after its write (spec 001 Edge Cases)", () => {
  beforeEach(() => vi.useFakeTimers({ toFake: ["setTimeout"] }));
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("is left as it is when the platform kept it", async () => {
    const p = platform();
    await saveRecord("acme", "base:project:41", { slug: "a" });
    await later();
    expect(p.reads()).toHaveLength(1);
    expect(p.writes()).toHaveLength(1);
  });

  it("is written again when another write took it away, then read back once more", async () => {
    let undo = 1;
    const p = platform((row) => {
      if (undo-- > 0) delete row["base:project:42"];
      return ok(row);
    });
    await saveRecord("acme", "base:project:42", { slug: "b" });
    await later();
    expect(p.writes()).toHaveLength(2);
    expect(p.writes()[1].body).toEqual({ metadata: { "base:project:42": { slug: "b" } } });
    await later();
    expect(p.reads()).toHaveLength(2);
    expect(p.writes()).toHaveLength(2);
  });

  it("is written again when it is back to a value this tab read before writing it", async () => {
    const before = { slug: "before" };
    let undo = false;
    const p = platform((row) => ok(undo ? { ...row, "base:project:43": before } : row));
    p.row["base:project:43"] = before;
    await readRecords("acme", "ada", "ada");
    await saveRecord("acme", "base:project:43", { slug: "after" });
    undo = true;
    await later();
    undo = false;
    await later();
    expect(p.writes()).toHaveLength(2);
    expect(p.row["base:project:43"]).toEqual({ slug: "after" });
  });

  it("is left to a newer write from another tab or browser, even one this tab read since", async () => {
    const p = platform((row) => ok({ ...row, "base:project:44": { slug: "theirs" } }));
    await saveRecord("acme", "base:project:44", { slug: "mine" });
    await readRecords("acme", "ada", "ada");
    await later();
    await later();
    expect(p.reads()).toHaveLength(2);
    expect(p.writes()).toHaveLength(1);
  });

  it("is never written again over a newer write of it from this tab", async () => {
    let undo = true;
    const p = platform(async (row) => {
      if (!undo) return ok(row);
      undo = false;
      // The newer write lands while the read is on its way back, which finds the older one gone.
      await saveRecord("acme", "base:project:53", { slug: "newer" });
      delete row["base:project:53"];
      return ok(row);
    });
    await saveRecord("acme", "base:project:53", { slug: "older" });
    await later();
    await later();
    expect(p.writes().map((c) => (c.body as { metadata: Row }).metadata["base:project:53"])).toEqual([{ slug: "older" }, { slug: "newer" }]);
    expect(p.row["base:project:53"]).toEqual({ slug: "newer" });
  });

  it("is read back after the last of two writes only", async () => {
    const p = platform();
    await saveRecord("acme", "base:project:45", { slug: "1" });
    await saveRecord("acme", "base:project:45", { slug: "2" });
    await later();
    expect(p.reads()).toHaveLength(1);
  });

  it("still undone after every rewrite, is named once, on its own project's page", async () => {
    const p = platform((row) => {
      delete row["base:version:46:1"];
      return ok(row);
    });
    await saveRecord("acme", "base:version:46:1", { n: 1 });
    for (let i = 0; i <= REWRITES; i++) await later();
    expect(p.reads()).toHaveLength(1 + REWRITES);
    expect(p.writes()).toHaveLength(1 + REWRITES);
    const elsewhere = vi.fn<OnLost>();
    const here = vi.fn<OnLost>();
    const again = vi.fn<OnLost>();
    const stops = [watchLost("acme", 47, elsewhere), watchLost("acme", 46, here), watchLost("acme", 46, again)];
    expect(elsewhere).not.toHaveBeenCalled();
    expect(here).toHaveBeenCalledOnce();
    expect(here).toHaveBeenCalledWith(expect.objectContaining({ kind: "conflict", body: "the platform kept undoing base:version:46:1" }));
    expect(again).not.toHaveBeenCalled();
    for (const stop of stops) stop();
  });

  it("names why when the platform can't be read back, after reading it again", async () => {
    const p = platform(() => ({ status: 500, body: {} }));
    const here = vi.fn<OnLost>();
    const stop = watchLost("acme", 48, here);
    await saveRecord("acme", "base:project:48", { slug: "x" });
    for (let i = 0; i <= REWRITES; i++) await later();
    expect(p.reads()).toHaveLength(1 + REWRITES);
    expect(p.writes()).toHaveLength(1);
    expect(here).toHaveBeenCalledWith(expect.objectContaining({ kind: "server" }));
    stop();
  });

  it("is written one at a time across the browser's tabs", async () => {
    expect(await twoWrites("base:project:49", "base:project:50")).toEqual({ reached: 1, order: ["base:project:49", "base:project:50"] });
  });

  it("is written at once where the browser has no Web Locks", async () => {
    vi.stubGlobal("navigator", {});
    expect((await twoWrites("base:project:51", "base:project:52")).reached).toBe(2);
  });
});
