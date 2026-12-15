import { afterEach, describe, expect, it, vi } from "vitest";
import { hasDraft, keptDraft, saveDraft, takeDraft } from "../lib/base/draft";

afterEach(() => vi.unstubAllGlobals());

function stubSession() {
  const store = new Map<string, string>();
  vi.stubGlobal("sessionStorage", {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
    removeItem: (key: string) => void store.delete(key),
  });
  return store;
}

describe("a description kept through sign-in", () => {
  it("can be shown again without being taken", () => {
    stubSession();
    expect(keptDraft()).toBe("");
    saveDraft("a booking page");
    expect(keptDraft()).toBe("a booking page");
    expect(hasDraft()).toBe(true);
  });

  it("is read once, then gone", () => {
    const store = stubSession();
    saveDraft("a booking page");
    expect([...store.keys()]).toEqual(["base:draft"]);
    expect(hasDraft()).toBe(true);
    expect(takeDraft()).toBe("a booking page");
    expect(takeDraft()).toBeNull();
    expect(hasDraft()).toBe(false);
    expect(store.size).toBe(0);
  });

  it("is null when none was kept, as after a sign-in finished in another tab", () => {
    stubSession();
    expect(takeDraft()).toBeNull();
  });
});
