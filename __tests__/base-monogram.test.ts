import { describe, expect, it } from "vitest";
import { DARK_INK, MONOGRAM_TILES, monogram } from "../lib/base/monogram";

const lum = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((s) => (s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

describe("monogram", () => {
  it("takes the first letters of the first two words", () => {
    expect(monogram("Yoga booking page", 1).initials).toBe("YB");
    expect(monogram("shop", 1).initials).toBe("S");
    expect(monogram("E2E 1796: a page", 1).initials).toBe("E1");
    expect(monogram("  --  ", 1).initials).toBe("?");
  });

  it("gives the same project the same tile, and spreads ids over the palette", () => {
    expect(monogram("a", 42).colour).toBe(monogram("b", 42).colour);
    expect(new Set([0, 1, 2, 3, 4, 5, 6].map((id) => monogram("a", id).colour)).size).toBe(MONOGRAM_TILES.length);
    expect(monogram("a", -3).colour).toBe(monogram("a", 3).colour);
  });

  it("holds its initials at 4.5:1 on every tile", () => {
    for (const { colour, ink } of MONOGRAM_TILES) expect(contrast(colour, ink === "white" ? "#ffffff" : DARK_INK)).toBeGreaterThanOrEqual(4.5);
  });
});
