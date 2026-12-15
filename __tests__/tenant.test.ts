import { describe, it, expect, beforeEach, vi } from "vitest";

/**
 * lib/iblai/tenant.ts — Base is multi-org: the URL names the platform, admin
 * detection reads the `tenants` list the sign-in persisted, and `main` is never
 * a platform to build on.
 */

const load = async () => await import("../lib/iblai/tenant");

function stubWindow(store: Record<string, string>, pathname = "/") {
  const ls = {
    getItem: (k: string) => store[k] ?? null,
    setItem: (k: string, v: string) => {
      store[k] = v;
    },
    removeItem: (k: string) => {
      delete store[k];
    },
  };
  vi.stubGlobal("window", { localStorage: ls, location: { pathname } });
  vi.stubGlobal("localStorage", ls);
}

beforeEach(() => {
  vi.resetModules();
  vi.unstubAllGlobals();
});

describe("routeTenant", () => {
  it("reads the platform from /platform/<key>/… and nothing else", async () => {
    const { routeTenant } = await load();
    expect(routeTenant("/platform/acme/projects/7")).toBe("acme");
    expect(routeTenant("/platform/acme")).toBe("acme");
    expect(routeTenant("/start")).toBe("");
    expect(routeTenant("/")).toBe("");
  });
});

describe("resolveAppTenant", () => {
  it("prefers the URL, then app_tenant, then the SDK's tenant", async () => {
    stubWindow({ app_tenant: "saved", tenant: "sdk" }, "/platform/acme/projects");
    expect((await load()).resolveAppTenant()).toBe("acme");

    vi.resetModules();
    stubWindow({ app_tenant: "saved", tenant: "sdk" }, "/start");
    expect((await load()).resolveAppTenant()).toBe("saved");

    vi.resetModules();
    stubWindow({ tenant: "sdk" }, "/start");
    expect((await load()).resolveAppTenant()).toBe("sdk");

    vi.resetModules();
    stubWindow({}, "/");
    expect((await load()).resolveAppTenant()).toBe("");
  });
});

describe("platformPath", () => {
  it("puts a path inside the platform the URL names", async () => {
    stubWindow({}, "/platform/acme/profile");
    const { platformPath } = await load();
    expect(platformPath()).toBe("/platform/acme");
    expect(platformPath("/admin/users")).toBe("/platform/acme/admin/users");
  });
});

describe("isTenantAdmin", () => {
  it("is true only when the URL's platform says is_admin", async () => {
    stubWindow(
      { tenants: JSON.stringify([{ key: "main" }, { key: "acme", is_admin: true }]) },
      "/platform/acme",
    );
    expect((await load()).isTenantAdmin()).toBe(true);
  });

  it("is false for a member, for another platform's admin, and when signed out", async () => {
    stubWindow(
      { tenants: JSON.stringify([{ key: "acme", is_admin: false }, { key: "other", is_admin: true }]) },
      "/platform/acme",
    );
    expect((await load()).isTenantAdmin()).toBe(false);

    vi.resetModules();
    stubWindow({}, "/platform/acme");
    expect((await load()).isTenantAdmin()).toBe(false);
  });

  it("survives a corrupt tenants entry", async () => {
    stubWindow({ tenants: "{not json" }, "/platform/acme");
    const { isTenantAdmin, readTenants } = await load();
    expect(readTenants()).toEqual([]);
    expect(isTenantAdmin()).toBe(false);
  });
});

describe("buildablePlatforms", () => {
  it("keeps the platforms the user administers, never main", async () => {
    const { buildablePlatforms } = await load();
    expect(
      buildablePlatforms([
        { key: "main", is_admin: true },
        { key: "acme", is_admin: true },
        { key: "beta", is_admin: false },
        { key: "gamma" },
      ]).map((t) => t.key),
    ).toEqual(["acme"]);
  });

  it("refuses main and a platform the user isn't on, and nothing before the list is known", async () => {
    const { platformRefusal } = await load();
    const mine = [{ key: "acme", is_admin: true }, { key: "main" }];
    expect(platformRefusal("main", mine)).toBe("main");
    expect(platformRefusal("main", [])).toBe("main");
    expect(platformRefusal("zeta", mine)).toBe("notYours");
    expect(platformRefusal("zeta", [])).toBeNull();
    expect(platformRefusal("acme", mine)).toBeNull();
    expect(platformRefusal("", mine)).toBeNull();
  });
});

describe("currentTenantRecord", () => {
  it("keeps the provider's compact record, so the SDK knows an admin", async () => {
    const { currentTenantRecord } = await load();
    const record = { key: "acme", is_admin: true, org: "acme", platform_name: "Acme", is_advertising: false, is_enterprise: false, show_paywall: true, enable_monetization: true };
    expect(JSON.parse(currentTenantRecord(record))).toEqual(record);
  });

  it("drops a platforms-list entry to the same fields, its advertising flag read from its metadata", async () => {
    const { currentTenantRecord } = await load();
    const entry = { key: "acme", is_admin: false, org: "acme", platform_name: "Acme", metadata: { is_advertising: true, logo: "x".repeat(5000) }, lms_url: "https://x" };
    const stored = currentTenantRecord(entry);
    expect(JSON.parse(stored)).toEqual({ key: "acme", is_admin: false, org: "acme", platform_name: "Acme", is_advertising: true });
    expect(stored.length).toBeLessThan(200);
  });

  it("leaves a bare key as it is", async () => {
    const { currentTenantRecord } = await load();
    expect(currentTenantRecord("acme")).toBe("acme");
  });
});

describe("platformsRead", () => {
  const query = (over: Partial<{ data: { key: string }[]; error: unknown; isError: boolean; isFetching: boolean }> = {}) => ({
    data: undefined,
    error: undefined,
    isError: false,
    isFetching: false,
    ...over,
  });

  it("is reading until the list arrives, and answered once it has", async () => {
    const { platformsRead } = await load();
    expect(platformsRead(query({ isFetching: true }), false, false)).toEqual({ status: "reading" });
    expect(platformsRead(query({ data: [{ key: "acme" }] }), false, false)).toEqual({ status: "answered", tenants: [{ key: "acme" }] });
  });

  it("keeps a list on hand answered while it is read again, so the SDK's own read never reopens the gate", async () => {
    const { platformsRead } = await load();
    expect(platformsRead(query({ data: [{ key: "acme" }], isFetching: true }), false, false)).toEqual({ status: "answered", tenants: [{ key: "acme" }] });
  });

  it("is failed when the last read failed, even with an older list on hand, and refused on a 403", async () => {
    const { platformsRead } = await load();
    const failed = query({ data: [{ key: "acme" }], error: { status: 500, data: "x" }, isError: true });
    expect(platformsRead(failed, false, false)).toEqual({ status: "failed" });
    expect(platformsRead(query({ error: { status: 403, data: {} }, isError: true }), false, false)).toEqual({ status: "refused", sessionHolds: false });
    expect(platformsRead(query({ error: { status: 403, data: {} }, isError: true }), true, false)).toEqual({ status: "refused", sessionHolds: true });
  });

  it("is failed once the SDK's provider gave up on the platform, whatever the list says", async () => {
    const { platformsRead } = await load();
    expect(platformsRead(query({ data: [{ key: "acme" }] }), false, true)).toEqual({ status: "failed" });
  });
});

describe("membershipView", () => {
  const answered = (keys: string[]) => ({ status: "answered" as const, tenants: keys.map((key) => ({ key })) });

  it("opens a path that names no platform as before, whatever the read", async () => {
    const { membershipView } = await load();
    for (const read of [{ status: "reading" as const }, { status: "failed" as const }, answered([])]) {
      expect(membershipView("", read)).toEqual({ show: "platform" });
    }
  });

  it("refuses main at once, without waiting for the list", async () => {
    const { membershipView } = await load();
    expect(membershipView("main", { status: "reading" })).toEqual({ show: "refused", reason: "main" });
    expect(membershipView("main", answered(["main", "acme"]))).toEqual({ show: "refused", reason: "main" });
  });

  it("waits while the list is read", async () => {
    const { membershipView } = await load();
    expect(membershipView("acme", { status: "reading" })).toEqual({ show: "loading" });
  });

  it("opens a platform the fresh list holds, and refuses one it doesn't, an empty list included", async () => {
    const { membershipView } = await load();
    expect(membershipView("acme", answered(["acme", "main"]))).toEqual({ show: "platform" });
    expect(membershipView("zeta", answered(["acme"]))).toEqual({ show: "refused", reason: "notYours" });
    expect(membershipView("zeta", answered([]))).toEqual({ show: "refused", reason: "notYours" });
  });

  it("names a list that didn't load, never as a refusal or a sign-out", async () => {
    const { membershipView } = await load();
    expect(membershipView("acme", { status: "failed" })).toEqual({ show: "failed" });
  });

  it("holds a refused read until the session check says the session holds (FR-020)", async () => {
    const { membershipView } = await load();
    expect(membershipView("acme", { status: "refused", sessionHolds: false })).toEqual({ show: "loading" });
    expect(membershipView("acme", { status: "refused", sessionHolds: true })).toEqual({ show: "failed" });
  });
});
