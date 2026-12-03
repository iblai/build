import { describe, it, expect, vi, afterEach } from "vitest";
import {
  mergeAppNamespace,
  readAppNamespace,
  readUserMetadata,
  slugify,
  writeUserMetadataKey,
} from "../lib/iblai/metadata-core";

/**
 * lib/iblai/metadata-core.ts — the namespace rules both stores rely on:
 * everything this app writes lives under `apps.<slug>`, and a merge never
 * drops keys that belong to the OS or to other apps; per-user records are read
 * by owner and written one top-level key per PATCH.
 */

describe("slugify", () => {
  it("turns an app name into a stable key", () => {
    expect(slugify("Acme Support")).toBe("acme-support");
    expect(slugify("  My  App!! ")).toBe("my-app");
    expect(slugify("")).toBe("app");
  });
});

describe("readAppNamespace", () => {
  it("returns this app's object, or {} when absent or malformed", () => {
    expect(readAppNamespace(null)).toEqual({});
    expect(readAppNamespace({})).toEqual({});
    expect(readAppNamespace({ apps: { other: { x: 1 } } })).toEqual({});
    expect(readAppNamespace({ apps: { "base": "nope" } })).toEqual({});
    expect(readAppNamespace({ apps: { "base": { theme: "dark" } } })).toEqual({ theme: "dark" });
  });
});

describe("mergeAppNamespace", () => {
  const os = {
    overall_default_mentor: "abc",
    help_center_url: "https://docs.ibl.ai",
    auth_web_mentorai: { title: "Acme" },
    apps: { "vibe-agent": { access: "monthly" }, "base": { theme: "light", onboardingStep: 2 } },
  };

  it("merges the patch into this app's namespace only", () => {
    const out = mergeAppNamespace(os, { theme: "dark" });
    expect(out.apps).toEqual({
      "vibe-agent": { access: "monthly" },
      "base": { theme: "dark", onboardingStep: 2 },
    });
  });

  it("preserves every key that is not ours (the OS's own settings, other apps)", () => {
    const out = mergeAppNamespace(os, { theme: "dark" });
    expect(out.overall_default_mentor).toBe("abc");
    expect(out.help_center_url).toBe("https://docs.ibl.ai");
    expect(out.auth_web_mentorai).toEqual({ title: "Acme" });
    expect((out.apps as any)["vibe-agent"]).toEqual({ access: "monthly" });
  });

  it("removes only the keys asked for", () => {
    const out = mergeAppNamespace(os, {}, ["onboardingStep"]);
    expect((out.apps as any)["base"]).toEqual({ theme: "light" });
  });

  it("does not mutate the input", () => {
    const before = JSON.stringify(os);
    mergeAppNamespace(os, { theme: "dark" }, ["onboardingStep"]);
    expect(JSON.stringify(os)).toBe(before);
  });

  it("starts from scratch when the store is empty", () => {
    expect(mergeAppNamespace(undefined, { a: 1 })).toEqual({ apps: { "base": { a: 1 } } });
  });
});

describe("per-user records", () => {
  afterEach(() => vi.unstubAllGlobals());

  function stub(body: unknown) {
    const ls = { getItem: (k: string) => (k === "dm_token" ? "tok" : null) };
    vi.stubGlobal("localStorage", ls);
    const fetchMock = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(
      async () => new Response(JSON.stringify(body), { status: 200 }),
    );
    vi.stubGlobal("fetch", fetchMock);
    return fetchMock;
  }

  it("reads another user's metadata by username, and {} for none", async () => {
    const fetchMock = stub({ metadata: { "base:project:7": { slug: "x" } } });
    expect(await readUserMetadata("acme", "jane")).toEqual({ "base:project:7": { slug: "x" } });
    expect(String(fetchMock.mock.calls[0][0])).toMatch(
      /\/api\/core\/users\/platform-metadata\/\?platform_key=acme&username=jane$/,
    );
    stub({ metadata: null });
    expect(await readUserMetadata("acme")).toEqual({});
  });

  it("writes exactly one top-level key per PATCH", async () => {
    const fetchMock = stub({});
    await writeUserMetadataKey("acme", "base:version:7:2", { n: 2 });
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toMatch(/platform-metadata\/\?platform_key=acme$/);
    expect(init.method).toBe("PATCH");
    expect(JSON.parse(String(init.body))).toEqual({ metadata: { "base:version:7:2": { n: 2 } } });
  });
});
