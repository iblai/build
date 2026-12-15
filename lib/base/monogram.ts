/** BRAND.md's colours a project picture uses, each with the initials' colour that holds 4.5:1 on it. */
const TILES: { colour: string; ink: "white" | "dark" }[] = [
  { colour: "#0058cc", ink: "white" },
  { colour: "#004499", ink: "white" },
  { colour: "#0ea5e9", ink: "dark" },
  { colour: "#3b82f6", ink: "dark" },
  { colour: "#10b981", ink: "dark" },
  { colour: "#00b0ef", ink: "dark" },
  { colour: "#f59e0b", ink: "dark" },
];

/** The dark ink, on the lighter tiles. */
export const DARK_INK = "#020817";

/** A project's picture: up to two initials on a colour picked by its id (data-model.md Monogram). */
export function monogram(name: string, id: number): { initials: string; colour: string; ink: "white" | "dark" } {
  const words = name.match(/[\p{L}\p{N}]+/gu) ?? [];
  const initials = words.slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "?";
  const tile = TILES[Math.abs(Math.trunc(id)) % TILES.length]!;
  return { initials, ...tile };
}

export const MONOGRAM_TILES = TILES;
