import { describe, expect, it } from "vitest";
import { tone } from "../lib/base/state-tone";

describe("tone", () => {
  it("colours every state by its meaning", () => {
    expect(tone("live")).toBe("green");
    expect(tone("ready")).toBe("green");
    expect(tone("building")).toBe("blue");
    expect(tone("preparing")).toBe("blue");
    expect(tone("failed")).toBe("red");
    expect(tone("behind")).toBe("amber");
    expect(tone("new")).toBe("grey");
    expect(tone("unfinished")).toBe("grey");
    expect(tone("unreadable")).toBe("red");
  });
});
