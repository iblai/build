# Tasks: A Polished Look, and Motion Instead of Loading Text

**Input**: plan.md, spec.md

## Phase 1: Foundational

- [x] T001 Busy mark with a hidden live announcement, and a button spinner that keeps the label, in `components/busy.tsx`; Skeleton in `components/ui/skeleton.tsx`
- [x] T002 `base-card`, `base-rise`, the gradient focus ring and reduced motion in `app/globals.css`; the glow in `components/glow.tsx`

## Phase 2: User Story 1 — waits show motion (P1)

- [x] T003 [US1] `LoadingScreen` keeps its message for screen readers only, in `components/loading-screen.tsx` (LOOK-01, LOOK-03)
- [x] T004 [US1] Profile, notifications and account load with `LoadingScreen` instead of text, in `app/platform/[tenantKey]/{profile,notifications/[[...id]],account}/page.tsx` (LOOK-01)
- [x] T005 [US1] Buttons that wait show the spinner and keep their label: description box, onboarding, Show more, take down, organization settings Save (LOOK-02)
- [x] T006 [US1] Setting up, checking the machine, preparing a version and stopping show as `Busy` with no visible words (LOOK-04), in `components/landing/description-box.tsx`, `components/home/template-gallery.tsx`, `components/project/preview-pane.tsx`, `components/project/status-bar.tsx`
- [x] T007 [US1] Home's greeting and the projects list show skeletons while loading (LOOK-01)

## Phase 3: User Story 2 — first screen (P2)

- [x] T008 [US2] Home and the landing page: centred prompt, glow, greeting rising in (LOOK-06, LOOK-09), in `components/home/home.tsx`, `components/landing/landing.tsx`
- [x] T009 [US2] Description box: gradient focus border, brand gradient Start button (LOOK-07)
- [x] T010 [US2] Template cards and project rows lift on hover and focus (LOOK-08)

## Phase 4: User Story 3 — one look (P3)

- [x] T011 [US3] Cards, dialogs (onboarding, Search) rise in; empty states with the gradient tile (LOOK-10 to LOOK-12)

## Phase 5: Polish

- [X] T012 Journey `e2e/journeys/look.journey.spec.ts`: LOOK-01 to LOOK-12, with checkpoints in `e2e/coverage.json` and `e2e/COVERAGE.md` Done: LOOK-01 to LOOK-17 passed live in the full run of 2026-12-15; LOOK-16 now pages past projects with no version to find a built one.
- [ ] T013 Gates: typecheck, lint, unit, build, a touch test at 1440 and 412 px

## Phase 6: User Story 4 — every page (P2)

- [x] T014 [US4] Page header with the gradient icon tile and a one-line purpose for every signed-in page; descriptions in `messages/en.json` (LOOK-13), in `components/page-header.tsx` and each page
- [x] T015 [US4] The faint top glow and rise-in on every signed-in page, from the platform layout's `<main>` (LOOK-14), in `app/platform/[tenantKey]/layout.tsx`
- [x] T016 [US4] SDK-hosted pages: header above, panel full width under it (LOOK-15): settings, connectors, automations, profile, account, notifications, admin pages
- [x] T017 [US4] Project page: toolbar, preview frame, versions list and publish bar in Base's card and motion (LOOK-16), in `components/project/*`
- [x] T018 [US4] `/start`, sign-in return, not-found and refused-platform pages with the landing's glow and type (LOOK-17)

## Phase 7: Convergence

- [x] T019 LOOK-16 opens a project whose newest version is ready (its pill says Ready, Published or Changes not published), not any row with a version, and gives the preview a minute and a half (`e2e/journeys/look.journey.spec.ts`) per US4/LOOK-16 (fails live: on 2026-12-08 it opened a project whose newest version had failed, which has no frame) Done: LOOK-16 passed live in the run of 2026-12-09.
- [X] T020 A ring for keyboard focus on Base's own rows and cards: `components/projects/project-row.tsx`, `components/projects/search-dialog.tsx`, `components/home/template-card.tsx` and `app/start/page.tsx` show the brand's blue ring on `:focus-visible`. LOOK-18 checkpoint in `e2e/journeys/look.journey.spec.ts`, `e2e/coverage.json` and `e2e/COVERAGE.md` per LOOK-18 (fails live: a 1.04:1 tint) Done 2026-12-15: LOOK-18 passes on a project row, a search result, a template card (whose ring eases in over 150 ms) and a platform on `/start`.
- [X] T021 A project's page keeps its edges: the Preview pane's rows share one padding (`components/project/preview-pane.tsx`), and at desktop width the chat's status line and boxes start on the title's line and the preview's rows end with the top bar's last control (`components/project/workspace.tsx`, `components/project/chat-pane.tsx`, `components/project/status-bar.tsx`). LOOK-19 checkpoint in `e2e/journeys/look.journey.spec.ts` per LOOK-19 (fails live: 265 and 272 against 288; 1428 against 1408) Done 2026-12-15: measured live at 1440 px: title, chat frame and status line at x 288, the preview's rows from 745.6 to 1408 with the top bar; at 412 px every Preview row from 16 to 396. LOOK-19 passes. The chat's frame, not the box inside it, sits on the title's line, as BUILD-24 has it at 412 px.
- [X] T022 The member's notice and a missing project carry an icon and one action, and a project's address is always titled: `components/platform/admin-only.tsx` offers the platform chooser, `app/platform/[tenantKey]/projects/[projectId]/page.tsx` offers the way back and titles itself whatever it shows. LOOK-12 covers both states and LOOK-20 is new, in `e2e/journeys/look.journey.spec.ts` per LOOK-12, LOOK-20 Done 2026-12-15: LOOK-12 and LOOK-20 pass; a member's Choose a platform opens the sign-in service's chooser.

## Phase 8: Convergence

- [X] T023 Put Settings’ audit log on the header’s line, per LOOK-21 (QA Q2/LOOK-1): `components/settings/settings-page.tsx` holds the SDK’s `AnalyticsPlatformAuditLog` in the page’s own padding, as its other sections, Connectors and Automations hold their panels; nothing inside the panel changes. Measured by hand in Chrome on 2026-12-16: at 1280 px the header’s icon tile and the panel’s two boxes all start at 288 px (the boxes were at 256 px); at 412 px all at 16 px, with nothing scrolling sideways. The cost: at 1280 px with the sidebar open the table has 943 px for its 976 px and scrolls sideways inside its own box, the last 21 px of View out of sight; it fits from 1313 px.
- [ ] T024 Journey LOOK-21 in `e2e/journeys/look.journey.spec.ts`, with its checkpoint in `e2e/coverage.json` and `e2e/COVERAGE.md`: at 1440 and 412 px the panel’s outermost bordered boxes that span the page start where the header starts. Written and in the ledger; its measure ran by hand in the page (288 and 16 px); the journey itself has not run, since no saved session signs in (spec 008 T061).
  - 2026-12-17: nothing runs the journey since constitution 2.0.0; LOOK-21 waits on a Chrome pass that drives it at 1440 and 412 px, not on a saved session.
