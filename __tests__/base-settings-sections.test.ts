import { describe, expect, it } from "vitest";
import { SECTIONS } from "../lib/base/settings-sections";

describe("SECTIONS", () => {
  it("holds the four sections the SDK footer does not open, platform first", () => {
    expect(SECTIONS).toEqual(["platform", "limits", "agent", "audit"]);
  });
});
