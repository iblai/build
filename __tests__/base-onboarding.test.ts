import { describe, expect, it } from "vitest";
import { firstName, NAME_MAX, nameProblem, shouldAsk } from "../lib/base/onboarding";

describe("onboarding", () => {
  it("names an empty or too long name, and passes one that fits", () => {
    expect(nameProblem("   ")).toBe("empty");
    expect(nameProblem("x".repeat(NAME_MAX + 1))).toBe("tooLong");
    expect(nameProblem(` ${"😀".repeat(NAME_MAX)} `)).toBeNull();
    expect(nameProblem("Ada Lovelace")).toBeNull();
  });

  it("asks only once the metadata loaded, and never after done", () => {
    expect(shouldAsk(false, {})).toBe(false);
    expect(shouldAsk(true, {})).toBe(true);
    expect(shouldAsk(true, { onboardingDone: false })).toBe(true);
    expect(shouldAsk(true, { onboardingDone: true })).toBe(false);
  });

  it("greets by the name's first word, or by nothing", () => {
    expect(firstName("  Ada  Lovelace ")).toBe("Ada");
    expect(firstName("")).toBe("");
    expect(firstName(undefined)).toBe("");
    expect(firstName(42)).toBe("");
  });
});
