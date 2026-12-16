# Tasks: Crisp and Dense

**Input**: plan.md, spec.md, research.md, data-model.md, contracts/ui.md

Tests: the constitution asks for them (V, VII): unit tests for the pure helpers, journey DENSE-01 to DENSE-12.

## Phase 1: Setup

- [X] T001 "Before" screenshots of Home, Projects, Templates and Settings at 1440 × 900 and 412 px into `/tmp/base-006/before/` (outside the repo: they show the platform key; spec 005's after set, before the platform logo)

## Phase 2: Foundational

- [X] T002 [P] `monogram(name, id)` per data-model.md `Monogram.initials`, `Monogram.colour`, `Monogram.ink`, in `lib/base/monogram.ts`; unit test in `__tests__/base-monogram.test.ts` (every colour/ink pair ≥ 4.5:1)
- [X] T003 [P] `tone(state)` per data-model.md `StatePill.tone` and the `StatePill` component (dot + words, 12 px, `rounded-md`), in `components/projects/state-pill.tsx`; the pure `tone` in `lib/base/state-tone.ts` with a unit test in `__tests__/base-state-tone.test.ts` covering every `ProjectState`
- [X] T004 [P] One system in `app/globals.css`: `base-card` radius 8 px, 1 px `gray-200` border, no resting shadow, hover `gray-300` with a hairline shadow (research R5)

## Phase 3: User Story 1 — lists that say what matters (P1)

**Goal**: each project row carries picture, name, pill, version/address, time. **Independent test**: Projects with built, building, failed and empty projects; every row has a coloured pill and is ≤ 64 px.

- [X] T005 [US1] `useProjectList({ owner, limit })` lifted out of `app/platform/[tenantKey]/projects-home.tsx` into `lib/base/use-project-list.ts`, Projects using it unchanged in behaviour (research R3)
- [X] T006 [US1] `ProjectRow`: monogram 36 px, name ellipsed with a title, `StatePill`, `v<n>` and the published address, relative time; ≤ 64 px; at 412 px the version line and time wrap under the name (DENSE-01, DENSE-02, DENSE-04), in `components/projects/project-row.tsx`
- [X] T007 [US1] `ProjectList` renders `ProjectRow`s; placeholders take the new row's height, in `components/projects/project-list.tsx`
- [X] T008 [US1] Mine/Shared with me and a Search button (opening the search dialog) on one toolbar line, in `app/platform/[tenantKey]/projects-home.tsx`, which mounts its own `SearchDialog` (DENSE-03)

## Phase 4: User Story 2 — pages that use their space (P1)

**Goal**: content high on every page. **Independent test**: at 1440 × 900 the first content of each page starts ≤ 150 px from the top.

- [X] T009 [P] [US2] Top bar `h-14` at every width, in `components/navbar/nav-bar.tsx` (DENSE-05)
- [X] T010 [P] [US2] `PageHeader` compact by default: 32 px tile, 20 px title, 13 px description, `pt-5 pb-3`, no band; drop the `compact` prop, in `components/page-header.tsx` and `components/project/workspace.tsx` (DENSE-06)
- [X] T011 [P] [US2] Remove the faint glow from the platform layout, in `app/platform/[tenantKey]/layout.tsx`; Home and the landing page keep `Glow` (DENSE-09)
- [X] T012 [US2] Home: greeting and prompt, then Recent projects (`useProjectList({ owner: "mine", limit: 5 })`, `ProjectRow`, "All projects"), then four templates in one row; no recent block when there are none (DENSE-07), in `components/home/home.tsx`
- [X] T013 [P] [US2] Templates: four to a row at ≥ 1280 px, 56 px covers with a 24 px icon, filters on one line, in `components/home/template-card.tsx` and `components/home/template-gallery.tsx` (DENSE-08)
- [X] T014 [P] [US2] Page bodies `py-4 gap-4` on Projects, Templates, Connectors, Automations, Settings, in their page components

## Phase 5: User Story 3 — one quiet visual system (P2)

**Goal**: one radius, one border, one type scale. **Independent test**: sampled styles across Home, Projects, Templates, Settings.

- [X] T015 [US3] Sweep Base's own components for sizes off the scale (12/13/14/16/20) and radii other than 8 px (cards, rows, inputs, pills, search field, chips), in `components/home/`, `components/projects/`, `components/landing/description-box.tsx`, `components/empty-state.tsx` (DENSE-10, DENSE-11)
- [X] T016 [US3] Colour only where it means something: no tinted icon tiles or accents outside the primary button, links, pills, monograms and covers (DENSE-12), same files as T015

## Phase 6: Polish & Cross-Cutting

- [X] T017 Journey `e2e/journeys/dense.journey.spec.ts`: DENSE-01 to DENSE-12 at 1440 and 412 px; checkpoints in `e2e/coverage.json` and `e2e/COVERAGE.md`
- [X] T018 Update what this reverses: spec 003 LOOK-14 (glow on every page → Home and landing), spec 005 POLISH-05 (header ≥ 20 px stays true), LOOK-10/13 header locators, in `e2e/journeys/look.journey.spec.ts`, `e2e/journeys/polish.journey.spec.ts`; note the reversal in `specs/003-polished-look/spec.md`
- [X] T019 Gates: `pnpm typecheck`, `pnpm test`, oxlint (`rtk proxy`), `pnpm e2e:coverage`, Prettier on changed files only (the repo has no formatter configured: no Prettier config, dependency or script, so none was run)
- [ ] T020 Run the dense, polish, logo, settings and look journeys on Chrome; "after" screenshots into `/tmp/base-006/after/`; give the maintainer the URLs (SC-004)
  - 2026-12-17: since constitution 2.0.0 the journeys are driven in a Chrome pass through `claude --chrome`, not run.
- [x] T021 Give the dense journey's tests a minute and a half: under a full run's load the project list took over 30 s to show its first row (`e2e/journeys/dense.journey.spec.ts`) per DENSE-02 (fails live: timed out on 2026-12-08) Done: DENSE-01 to DENSE-12 passed live in the run of 2026-12-09.

## Dependencies

- Phase 2 before the stories; T005 before T006–T008 and T012; T002, T003 before T006; T004 before T015.
- US1 and US2 are independent except T012 (needs T005, T006); US3 after both; T017–T020 last.

## Parallel examples

- Phase 2: T002, T003, T004 together.
- US2: T009, T010, T011, T013, T014 together.

## Implementation Strategy

MVP: Phase 2 + US1 (the Projects list) + T009–T011 (bar, header, glow): the biggest visible change for the least work. Then Home and Templates, the system sweep, and the journeys.
