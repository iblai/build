# Data Model: Crisp and Dense

No stored data.

## Monogram
- `monogram(name: string, id: number): { initials: string; colour: string; ink: "white" | "dark" }` — `initials`: 1–2 upper-case letters or digits from the first two words, `?` when none; `colour`: one of the seven in research R1, by `id mod 7`; `ink`: the text colour that holds 4.5:1 on it.

## StatePill
- `tone(state: ProjectState): "green" | "blue" | "red" | "amber" | "grey"` — every `ProjectState` (lib/base/list.ts) maps to exactly one tone (research R2).
