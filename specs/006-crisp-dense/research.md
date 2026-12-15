# Research: Crisp and Dense

## R1 — The project picture
- **Decision**: a 36 px square tile, radius 8, with up to two initials (first letters of the first two words of the name, letters or digits; `?` when none) on one colour of BRAND.md's palette chosen by `id mod 7` (`#0058cc`, `#004499`, `#0ea5e9`, `#3b82f6`, `#10b981`, `#00b0ef`, `#f59e0b`), the initials in whichever of white or `#020817` holds 4.5:1 on it (white on the two deep blues, `#020817` on the rest).
- **Rationale**: same project, same picture, no request; a screenshot of the app would need a new service (constitution IX).
- **Alternatives**: the preview in a tiny iframe (heavy, one frame per row); a generic icon (doesn't tell rows apart).

## R2 — State pills
- **Decision**: one `StatePill` mapping `ProjectState` to tone: `live`, `ready` → green (`#10b981` dot, `bg-emerald-50 text-emerald-800`); `building`, `preparing` → blue (`#0058cc` dot pulsing only under `motion-safe`, `bg-[#eef6fc] text-[#004499]`); `failed` → red (`bg-red-50 text-red-800`); `behind` → amber (`bg-amber-50 text-amber-800`); `new`, `unfinished` → grey (`bg-gray-100 text-gray-700`). Text 12 px, the state's existing words (`Projects.states.*`).
- **Rationale**: every text/background pair is ≥ 4.5:1; colour always comes with words (VII).

## R3 — One list read for Projects and Home
- **Decision**: lift the list state (summaries, loading, error, more, owner) from `projects-home.tsx` into `useProjectList({ owner, limit })` in `lib/base/use-project-list.ts`; Home calls it with `owner: "mine", limit: 5` and shows rows without Show more, plus "All projects" linking to Projects.
- **Rationale**: no second read path; the same states and errors on both pages.

## R4 — Space and glow
- **Decision**: top bar `h-14` at every width; `PageHeader` default becomes today's compact block with a 20 px title and 13 px description, `pt-5 pb-3`, no band; page bodies `py-4 gap-4`. The layout's `<Glow faint />` is removed; `Glow` stays in Home and the landing page. Templates grid `xl:grid-cols-4`, cover `h-14` with a 24 px icon.
- **Rationale**: DENSE-05/06/08/09; first content within 150 px (56 bar + ~72 header + 16).

## R5 — One system
- **Decision**: `base-card` = `rounded-lg border border-gray-200 bg-white`, hover `border-gray-300 shadow-sm` (lift kept, 1 px); inputs and pills on the same radius (pills `rounded-md`, 8 px at their height reads as pill-like and keeps one radius); text sizes only `text-xs` (12), `text-[13px]`, `text-sm` (14), `text-base` (16), `text-xl` (20), with Home's greeting and the landing headline larger.
- **Rationale**: DENSE-10/11; crisp rather than crowded.
