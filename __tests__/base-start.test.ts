import { describe, expect, it } from "vitest";
import { freePlanUrl, startRoute } from "../lib/base/start";

const main = { key: "main", is_admin: true };
const acme = { key: "acme", is_admin: true, platform_name: "Acme" };
const zen = { key: "zen", is_admin: true, platform_name: "Zen" };
const member = { key: "club", is_admin: false };

describe("where a signed-in visitor starts", () => {
  it("goes straight to the one platform they can build on, never main", () => {
    expect(startRoute([main, acme, member], "a CRM", true)).toEqual({ kind: "go", key: "acme" });
  });

  it("asks which one when there are several, and offers the free plan when there are none", () => {
    expect(startRoute([main, acme, zen], "a CRM", true)).toEqual({ kind: "choose", platforms: [acme, zen] });
    expect(startRoute([main, member], "a CRM", true)).toEqual({ kind: "none" });
    expect(startRoute([], null, false)).toEqual({ kind: "none" });
  });

  it("says the description was lost when one was typed but did not come back", () => {
    expect(startRoute([acme], null, true)).toEqual({ kind: "lost" });
    expect(startRoute([acme], null, false)).toEqual({ kind: "go", key: "acme" });
  });
});

describe("the free plan's checkout", () => {
  it("returns through sign-in to the given address, whether it succeeds or is cancelled", () => {
    const url = new URL(freePlanUrl("https://api.iblai.app/dm/", "https://login.iblai.app/login?app=custom&redirect-to=https%3A%2F%2Fbase.iblai.me"));
    expect(url.origin + url.pathname).toBe("https://api.iblai.app/dm/api/service/stripe/checkout/redirect/credits-free-plan/");
    expect(url.searchParams.get("redirect_url")).toBe("https://login.iblai.app/login?app=custom&redirect-to=https%3A%2F%2Fbase.iblai.me");
    expect(url.searchParams.get("cancel_url")).toBe(url.searchParams.get("redirect_url"));
  });
});
