import { describe, it, expect, beforeEach, vi } from "vitest";

/**
 * lib/iblai/platform-switch.ts — a switch made in the sign-in service's chooser (spec 008):
 * the mark the tab that opened it keeps, where its sign-in lands, and when another tab follows.
 */

const opened = vi.hoisted(() => ({ calls: [] as Array<{ options: unknown; mark: string | null }> }));
vi.mock("@iblai/iblai-js/web-utils/auth", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  // Records what the chooser was opened with, and whether the mark was already there.
  openTenantSwitcher: (options: unknown) => {
    opened.calls.push({ options, mark: sessionStorage.getItem("base_platform_switch") });
    return null;
  },
}));

const load = async () => await import("../lib/iblai/platform-switch");

const MINUTE = 60_000;

function stubSession() {
  const store = new Map<string, string>();
  vi.stubGlobal("sessionStorage", {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, String(v)),
    removeItem: (k: string) => void store.delete(k),
  });
  return store;
}

beforeEach(() => {
  vi.resetModules();
  vi.unstubAllGlobals();
  opened.calls.length = 0;
  process.env.NEXT_PUBLIC_AUTH_URL = "https://login.example.test";
});

describe("the switch mark", () => {
  it("keeps the platform left and the time, in this tab's session storage", async () => {
    const store = stubSession();
    const { writeSwitchMark } = await load();
    writeSwitchMark("acme", 1_000);
    expect(JSON.parse(store.get("base_platform_switch")!)).toEqual({ from: "acme", at: 1_000 });
  });

  it("is read once: the read removes it", async () => {
    stubSession();
    const { writeSwitchMark, takeSwitchMark } = await load();
    writeSwitchMark("acme", 1_000);
    expect(takeSwitchMark(1_000 + MINUTE)).toEqual({ from: "acme", at: 1_000 });
    expect(takeSwitchMark(1_000 + MINUTE)).toBeNull();
  });

  it("counts for 10 minutes, and is removed when it no longer counts", async () => {
    const store = stubSession();
    const { writeSwitchMark, takeSwitchMark } = await load();
    writeSwitchMark("acme", 0);
    expect(takeSwitchMark(10 * MINUTE - 1)).toEqual({ from: "acme", at: 0 });
    writeSwitchMark("acme", 0);
    expect(takeSwitchMark(10 * MINUTE)).toBeNull();
    expect(store.has("base_platform_switch")).toBe(false);
  });

  it("is no mark when absent, unreadable or misshapen, and is removed all the same", async () => {
    const store = stubSession();
    const { takeSwitchMark } = await load();
    expect(takeSwitchMark()).toBeNull();
    for (const junk of ["{", "null", '"acme"', '{"from":"acme"}', '{"from":1,"at":2}']) {
      store.set("base_platform_switch", junk);
      expect(takeSwitchMark()).toBeNull();
      expect(store.has("base_platform_switch")).toBe(false);
    }
  });
});

describe("where a sign-in lands", () => {
  const mark = { from: "acme", at: 0 };

  it("without a mark, as before: the landing guard decides", async () => {
    const { switchLanding } = await load();
    expect(switchLanding("/start", { tenant: "beta" }, null)).toBe("/start");
    expect(switchLanding("/platform/beta/projects/7", { tenant: "beta" }, null)).toBe("/platform/beta/projects/7");
    expect(switchLanding("/platform/acme/projects/7", { tenant: "beta" }, null)).toBe("/start");
    expect(switchLanding("//evil.example", { tenant: "beta" }, null)).toBe("/");
  });

  it("after a switch this tab started, on the chosen platform's Home", async () => {
    const { switchLanding } = await load();
    // The default, the page left on the old platform, and anything off this origin.
    expect(switchLanding("/start", { tenant: "beta" }, mark)).toBe("/platform/beta");
    expect(switchLanding("/platform/acme/projects/7", { tenant: "beta" }, mark)).toBe("/platform/beta");
    expect(switchLanding("//evil.example/x", { tenant: "beta" }, mark)).toBe("/platform/beta");
    expect(switchLanding("https://evil.example/x", { tenant: "beta" }, mark)).toBe("/platform/beta");
  });

  it("keeps a page already on the chosen platform: a saved page or a refresh wins over the mark", async () => {
    const { switchLanding } = await load();
    expect(switchLanding("/platform/beta/projects/7", { tenant: "beta" }, mark)).toBe("/platform/beta/projects/7");
    expect(switchLanding("/platform/beta", { tenant: "beta" }, mark)).toBe("/platform/beta");
  });

  it("lands on ibl.ai's shared platform like any other, where Base says it doesn't build", async () => {
    const { switchLanding } = await load();
    expect(switchLanding("/start", { tenant: "main" }, mark)).toBe("/platform/main");
  });

  it("with a mark but no platform in the sign-in, as before", async () => {
    const { switchLanding } = await load();
    expect(switchLanding("/start", {}, mark)).toBe("/start");
    expect(switchLanding("/start", undefined, mark)).toBe("/start");
  });

  it("stays a path on this origin whatever the platform key holds", async () => {
    const { switchLanding } = await load();
    expect(switchLanding("/start", { tenant: "a/../../evil" }, mark)).toBe("/platform/a%2F..%2F..%2Fevil");
    expect(switchLanding("/start", { tenant: "//evil.example" }, mark)).toBe("/platform/%2F%2Fevil.example");
  });

  it("names the Home another tab follows to, on this origin whatever the key holds", async () => {
    const { platformHome } = await load();
    expect(platformHome("beta")).toBe("/platform/beta");
    expect(platformHome("//evil.example")).toBe("/platform/%2F%2Fevil.example");
  });
});

describe("following another tab's switch", () => {
  it("follows a new session token naming another platform", async () => {
    const { followTarget } = await load();
    expect(followTarget("dm_token", "new-token", "beta", "acme")).toBe("beta");
  });

  it("stays for a refresh on the same platform, a switch that only started, or a sign-out", async () => {
    const { followTarget } = await load();
    expect(followTarget("dm_token", "new-token", "acme", "acme")).toBeNull();
    expect(followTarget("tenant", "beta", "beta", "acme")).toBeNull();
    expect(followTarget("dm_token", null, "beta", "acme")).toBeNull();
    expect(followTarget("dm_token", "new-token", null, "acme")).toBeNull();
  });

  it("does nothing off a platform route", async () => {
    const { followTarget } = await load();
    expect(followTarget("dm_token", "new-token", "beta", "")).toBeNull();
  });

  it("before a page is up, follows at once: nothing can hold work yet (SWITCH-14)", async () => {
    const { followBeforePage } = await load();
    expect(followBeforePage(false, "dm_token", "new-token", "beta", "acme")).toBe("beta");
  });

  it("once a page is up, leaves the follow to it, which may hold work (FR-014)", async () => {
    const { followBeforePage } = await load();
    expect(followBeforePage(true, "dm_token", "new-token", "beta", "acme")).toBeNull();
  });

  it("before a page is up, still stays for a refresh, a switch that only started, or no platform route", async () => {
    const { followBeforePage } = await load();
    expect(followBeforePage(false, "dm_token", "new-token", "acme", "acme")).toBeNull();
    expect(followBeforePage(false, "tenant", "beta", "beta", "acme")).toBeNull();
    expect(followBeforePage(false, "dm_token", "new-token", "beta", "")).toBeNull();
  });
});

describe("the profile menu's Organizations", () => {
  it("marks this tab with the platform it leaves, then opens the chooser in its own tab", async () => {
    stubSession();
    const { openOrganizationChooser } = await load();
    openOrganizationChooser("acme");
    expect(opened.calls).toHaveLength(1);
    expect(opened.calls[0].options).toEqual({ authUrl: "https://login.example.test", tenant: "acme", popup: true });
    expect(JSON.parse(opened.calls[0].mark!)).toMatchObject({ from: "acme" });
  });
});
