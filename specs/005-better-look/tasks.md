# Tasks: A Better-Looking Base

**Input**: plan.md, spec.md, research.md, data-model.md, contracts/ui.md

Tests: the constitution asks for them (V, VII); journeys POLISH-01 to POLISH-10, unit tests for the pure helpers.

## Phase 1: Setup

- [X] T001 Take "before" screenshots of Home, Projects, Templates, Settings and the landing page at 1440 and 412 px (headless Chrome, playwright-cli) into `/tmp/base-005/before/` (outside the repo: they show the platform key) for SC-004

## Phase 2: Foundational

- [X] T002 [P] `.base-button` (`#2563EB → #0058cc`, white text, hover `#004499`); the outline in `#0058cc` as utilities on the landing link (a component class loses to the variant's border), in `app/globals.css` (research R6)
- [X] T003 [P] `SECTIONS` becomes `platform`, `limits`, `agent`, `audit` per data-model.md `Settings section.SECTIONS`, in `lib/base/settings-sections.ts`; unit test in `__tests__/base-settings-sections.test.ts`
- [X] T004 [P] `pageTitle(pathname)` per data-model.md `Page title.pageTitle`, in `lib/base/page-titles.ts`; unit test in `__tests__/base-page-titles.test.ts`

## Phase 3: User Story 1 — one clear way around (P1)

**Goal**: every destination listed once. **Independent test**: at 1440 and 412 px, Settings shows its sections only in the sidebar fold-out; the footer is the SDK's.

- [X] T005 [US1] Settings row becomes a `type: "menu"` fold-out (Platform, Members' credit limits, Base's agent, Audit log) with `aria-current` on the open one, in `components/platform/base-sidebar.tsx` (POLISH-01, POLISH-03)
- [X] T006 [US1] Settings page drops its tab strip; Platform mounts `OrganizationTab`, Members' credit limits mounts `BillingTab`, Base's agent and Audit log as before, in `components/settings/settings-page.tsx` (POLISH-02, research R1)
- [X] T007 [US1] `/settings/people`, `/settings/api-keys`, `/settings/domains` answer not-found through `SECTIONS`, in `app/platform/[tenantKey]/settings/[[...section]]/page.tsx` (research R2)
- [X] T008 [US1] Rewrite spec 002's Settings journey for the fold-out: SET-01 (four sections in the sidebar), drop SET-04 and SET-06, keep SET-02, SET-03, SET-05, SET-07, SET-08, in `e2e/journeys/settings.journey.spec.ts`; mark SET-04/SET-06 superseded by spec 005 in `specs/002-workspace-home/spec.md`

## Phase 4: User Story 2 — pages that look finished (P1)

**Goal**: the nine defects gone. **Independent test**: after-screenshots against the before set, plus POLISH-04 to POLISH-10.

- [X] T009 [P] [US2] Top bar shows `<platform> › <page>` from `pageTitle`, a project's name ellipsed with its full name on hover, in `components/navbar/nav-bar.tsx` (POLISH-04, research R3)
- [X] T010 [P] [US2] Empty avatar: check what `components/navbar/user-profile-button.tsx` passes the SDK; pass the name so initials show, or record an SDK follow-up in `specs/005-better-look/spec.md` (POLISH-04, research R10)
- [X] T011 [P] [US2] `PageHeader` without the band: `pt-8 pb-4`, `text-2xl` title, `text-sm` description, `size-10` tile, in `components/page-header.tsx` (POLISH-05, research R4)
- [X] T012 [P] [US2] Glow from eased multi-stop gradients plus a 3 % noise layer, no blur on the scaled layer, in `components/glow.tsx` and `app/globals.css` (POLISH-06, research R5)
- [X] T013 [US2] Start, New project, the not-found and refused way back use `.base-button`; the landing's "Your projects" uses the outline variant, in `components/landing/description-box.tsx`, `components/landing/landing.tsx`, `app/platform/[tenantKey]/projects-home.tsx`, `app/not-found.tsx`, `components/platform/platform-refused.tsx` (POLISH-07)
- [X] T014 [P] [US2] Every template gets `cover` per data-model.md `TemplateCover.cover`, in `lib/base/templates.ts`; unit test that each cover colour is in BRAND.md's palette in `__tests__/base-templates.test.ts` (research R7)
- [X] T015 [US2] Template card draws an 88 px gradient cover with its 32 px white icon above name and summary, in `components/home/template-card.tsx` (POLISH-08)
- [X] T016 [P] [US2] Project-list skeleton rows take a row's shape (title line, detail line, row height), in `components/projects/project-list.tsx` (POLISH-09, research R8)
- [X] T017 [P] [US2] `text-balance` on the landing headline and Home's greeting, in `components/landing/landing.tsx` and `components/home/home.tsx` (POLISH-10, research R9)
- [X] T018 [P] [US2] New strings (top bar trail label, Settings fold-out labels) in `messages/en.json`, typographic ’

## Phase 5: Polish & Cross-Cutting

- [X] T019 Journey `e2e/journeys/polish.journey.spec.ts`: POLISH-01 to POLISH-10 at 1440 and 412 px (contrast measured from computed colours; glow plateau ≤ 24 px; headline lines ≥ 2 words); checkpoints in `e2e/coverage.json` and `e2e/COVERAGE.md` Done: POLISH-01 to POLISH-10 passed live in the full run of 2026-12-15.
- [X] T020 Update spec 003's LOOK-10 and LOOK-13 for the new header (no `min-h-14` band) in `e2e/journeys/look.journey.spec.ts`
- [X] T021 Gates: `pnpm typecheck`, `pnpm test`, oxlint (`rtk proxy`), `pnpm e2e:coverage`, Prettier on changed files only (all four pass on 2026-12-15; the repo has no formatter configured, so none was run)
- [ ] T022 Run the polish, settings and look journeys on Chrome against the dev server; "after" screenshots into `/tmp/base-005/after/` and give the maintainer the URLs (SC-004)
  - 2026-12-17: since constitution 2.0.0 the journeys are driven in a Chrome pass through `claude --chrome`, not run.

## Dependencies

- Phase 2 before both stories; T003 before T005–T007; T004 before T009; T002 before T013; T014 before T015.
- US1 and US2 are independent of each other; T019–T022 last.

## Parallel examples

- Phase 2: T002, T003, T004 together.
- US2: T009, T010, T011, T012, T014, T016, T017, T018 together (different files).

## Implementation Strategy

MVP is US1 (one navigation) with T011 and T013 from US2, which fix the most visible defects; then the rest of US2, then the journeys.
