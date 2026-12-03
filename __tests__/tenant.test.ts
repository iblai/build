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
});
