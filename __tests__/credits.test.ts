import { describe, it, expect, beforeEach, vi } from "vitest";

/**
 * lib/iblai/credits.ts — out of credits as one DOM event (spec 008, iblai/base#323): every
 * source hands its 402 to `CreditExhaustionHandler` that way, and an item paywall never does.
 */

const load = async () => await import("../lib/iblai/credits");

let page: EventTarget;
beforeEach(() => {
  vi.resetModules();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  page = new EventTarget();
  vi.stubGlobal("document", page);
});

const caught = () => {
  const events: CustomEvent[] = [];
  page.addEventListener("creditsexhausted", (event) => {
    event.preventDefault();
    events.push(event as CustomEvent);
  });
  return events;
};

describe("reportCreditsExhausted", () => {
  it("dispatches one cancelable creditsexhausted carrying the refusal", async () => {
    const events = caught();
    const { reportCreditsExhausted, CREDIT_EXHAUSTION_EVENT } = await load();
    reportCreditsExhausted({ error: "Insufficient balance", detail: "x" });
    expect(CREDIT_EXHAUSTION_EVENT).toBe("creditsexhausted");
    expect(events).toHaveLength(1);
    expect(events[0].cancelable).toBe(true);
    expect(events[0].detail).toEqual({ type: "credits.exhausted", error: "Insufficient balance", detail: "x" });
  });

  it("names the refusal credits.exhausted with nothing else to say", async () => {
    const events = caught();
    const { reportCreditsExhausted } = await load();
    reportCreditsExhausted();
    expect(events[0].detail).toEqual({ type: "credits.exhausted" });
  });

  it("is quiet when the handler takes it", async () => {
    caught();
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const { reportCreditsExhausted } = await load();
    reportCreditsExhausted({ error: "Insufficient balance" });
    expect(error).not.toHaveBeenCalled();
  });

  it("says so in the console when no handler is mounted to take it", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const { reportCreditsExhausted } = await load();
    reportCreditsExhausted({ error: "Insufficient balance" });
    expect(error).toHaveBeenCalledWith("[ibl.ai] Out of credits, but no CreditExhaustionHandler is mounted.");
  });
});

describe("isItemPaywall", () => {
  it("is an item paywall's 402: has_access, item_type or pricing", async () => {
    const { isItemPaywall } = await load();
    expect(isItemPaywall({ has_access: false })).toBe(true);
    expect(isItemPaywall({ item_type: "course" })).toBe(true);
    expect(isItemPaywall({ pricing: {} })).toBe(true);
  });

  it("is not a credits refusal, nor a body that isn't an object", async () => {
    const { isItemPaywall } = await load();
    expect(isItemPaywall({ error: "Insufficient balance", pricing_table: {} })).toBe(false);
    expect(isItemPaywall(null)).toBe(false);
    expect(isItemPaywall("Payment required")).toBe(false);
    expect(isItemPaywall(undefined)).toBe(false);
  });
});
