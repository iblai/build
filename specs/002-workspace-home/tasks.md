# Tasks: The Workspace Around Projects

**Input**: Design documents from `/specs/002-workspace-home/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/platform-endpoints.md, quickstart.md

**Tests**: journeys are required (constitution V, VI): every journey ID gets a checkpoint in `e2e/journeys/` and `e2e/coverage.json`.

## Phase 1: Setup

- [X] T001 Add the message keys for Home, Templates, Search, Projects' tabs, Onboarding, Settings, Connectors and Automations to `messages/en.json`, every string Base's own (FR-017, FR-018)
- [X] T002 [P] Mark onboarding done for the shared test accounts in the e2e setup, through each account's own session (research R6), in `e2e/auth.setup.ts`

## Phase 2: Foundational

- [X] T003 Move spec 001's start flow (ensureBase, createProject, navigation, step and error state) out of `app/platform/[tenantKey]/projects-home.tsx` into a hook in `lib/base/start-project.ts` (plan Structure Decision)
- [X] T004 Move the projects list to `app/platform/[tenantKey]/projects/page.tsx` and make `app/platform/[tenantKey]/page.tsx` Home; keep `?start=1` (START-02) on Home; update spec 001's journeys that open the list in `e2e/journeys/*.journey.spec.ts` (research R1)
- [X] T005 Add Home, Projects, Templates, Search, Connectors, Automations and Settings to the Base section of `components/platform/base-sidebar.tsx`, New project to Home with the box focused (NAV-01, NAV-04, research R3)

## Phase 3: User Story 1 — Start from Home or a template (P1) 🎯 MVP

**Goal**: Home greets the builder and starts a project from a description or a template.

**Independent Test**: an admin picks a template on Home, sends its brief, and sees version 1.

- [X] T006 [P] [US1] Write the templates and their pure search and filter in `lib/base/templates.ts` per data-model.md Template.id, Template.category, Template.subcategories, Template.roles, Template.brief (at least eight, one per subcategory), with unit tests in `__tests__/base-templates.test.ts`
- [X] T007 [P] [US1] Template card (icon, name, summary, a button named by the name) in `components/home/template-card.tsx`
- [X] T008 [US1] Home: greeting by the first word of the account's name or none (HOME-01, HOME-02), the description box (HOME-03), the gallery with Browse all (TPL-01), templates for the user's role first (ONB-08), title "Home · Base", in `components/home/home.tsx` and `app/platform/[tenantKey]/page.tsx`
- [X] T009 [US1] Templates page: search, Websites/Apps, subcategories, the match count, no-match with Clear, one filter control at 412 px (TPL-02, TPL-06), in `app/platform/[tenantKey]/templates/page.tsx` and `components/home/template-gallery.tsx`
- [X] T010 [US1] Picking a template starts a project with its brief through `lib/base/start-project.ts`; a failed start is named beside the gallery with a retry and creates nothing twice (TPL-03, TPL-05)
- [X] T011 [US1] Journey `e2e/journeys/home.journey.spec.ts`: HOME-01–04, TPL-01–06, with checkpoints in `e2e/coverage.json` and `e2e/COVERAGE.md`

## Phase 4: User Story 2 — Find any project (P2)

**Goal**: Search, Mine and Shared with me.

**Independent Test**: an admin finds a project by a word of its description, and sees another admin's under Shared with me.

- [X] T012 [P] [US2] Project search with `?search=`, Base's agent's rows only, one request per 300 ms pause, latest answer wins, in `lib/base/search.ts` with unit tests in `__tests__/base-search.test.ts` (research R4)
- [X] T013 [US2] Search dialog opened from the sidebar: results as typed, each opening its project, no-match, a named failure with retry (FIND-01, FIND-04), in `components/projects/search-dialog.tsx`
- [X] T014 [US2] Mine / Shared with me on the Projects page, who started each shared one, the empty states (FIND-02, FIND-03), in `app/platform/[tenantKey]/projects/page.tsx` and `components/projects/project-list.tsx`
- [X] T015 [US2] Journey `e2e/journeys/navigate.journey.spec.ts`: NAV-01–05, FIND-01–04, with checkpoints in `e2e/coverage.json` and `e2e/COVERAGE.md`

## Phase 5: User Story 3 — Say who you are, once (P3)

**Goal**: three skippable onboarding steps, never asked again.

**Independent Test**: a reset account answers or skips, reloads, and is not asked again.

- [X] T016 [P] [US3] Onboarding answers and their validation in `lib/base/onboarding.ts` per data-model.md Onboarding answers.onboardingDone, Onboarding answers.role, Onboarding answers.companySize and the account name rule, with unit tests in `__tests__/base-onboarding.test.ts`
- [X] T017 [US3] Onboarding dialog in the platform layout: name, role, size, step of three, Skip and Skip all, the name to the account and the rest to `useUserSettings`, read back, a named failure with retry keeping input, shown only once the metadata read succeeded (ONB-01–ONB-06), in `components/onboarding/onboarding-dialog.tsx` and `app/platform/[tenantKey]/layout.tsx`
- [X] T018 [US3] Journey `e2e/journeys/onboarding.journey.spec.ts`: ONB-01–08, removing the account's onboarding key first, with checkpoints in `e2e/coverage.json` and `e2e/COVERAGE.md`

## Phase 6: User Story 4 — Run the platform from Settings (P4)

**Goal**: one Settings page of SDK sections.

**Independent Test**: an admin renames the platform, sets the members' default limit, creates and revokes a key, and finds those in the audit log.

- [X] T019 [US4] Settings page with its sections list and each section's title (SET-01): Platform, Members' credit limits, People, API keys, Base's agent, Domains, Audit log, hosting the SDK pieces of research R7 full width, in `app/platform/[tenantKey]/settings/[[...section]]/page.tsx` and `components/settings/settings-nav.tsx` (spec 005 lists the sections in the sidebar; People, API keys and Domains open from the SDK footer)
- [X] T020 [US4] Base's agent section: `AgentSettingsProvider` + `AgentSkillsTab` on Base's agent, no instructions editor (SET-05, FR-011), in `components/settings/base-agent-section.tsx` (built as `base-agent.tsx`)
- [X] T021 [US4] Journey `e2e/journeys/settings.journey.spec.ts`: SET-01–08 with the admin and the member, removing what it creates, with checkpoints in `e2e/coverage.json` and `e2e/COVERAGE.md`

## Phase 7: User Story 5 — Connect the tools an app needs (P5)

- [X] T022 [US5] Connectors page: `AgentSettingsProvider` on Base's agent + `McpTab`, `AdminOnly` for members (CONN-01–09), in `app/platform/[tenantKey]/connectors/page.tsx`
- [ ] T023 [US5] Journey `e2e/journeys/connectors.journey.spec.ts`: CONN-01–09, removing any connector it adds, with checkpoints in `e2e/coverage.json` and `e2e/COVERAGE.md` (2026-12-15: CONN-01, -02, -03, -06, -08 and -09 are tests and pass; CONN-04, -05 and -07 stay `test.fixme` until the test platform holds an outside tool's account or a connector server that answers)

## Phase 8: User Story 6 — Let an agent work on a schedule (P6)

- [X] T024 [US6] Automations page: the platform's agents (Base's first) and `AgentTasksTab` for the picked one, `AdminOnly` for members (AUTO-01–06), in `app/platform/[tenantKey]/automations/page.tsx`
- [X] T025 [US6] Journey `e2e/journeys/automations.journey.spec.ts`: AUTO-01–06, deleting the tasks it schedules, with checkpoints in `e2e/coverage.json` and `e2e/COVERAGE.md`

## Phase 9: Polish

- [X] T026 Every new page titled, 412 px with nothing scrolling sideways, axe clean in Base's markup (SC-006), checked in each journey Done 2026-12-15: `e2e/journeys/a11y.ts` (`expectSoundAt412`, `expectAxeClean`) in HOME-01, TPL-01, FIND-01, FIND-02, ONB-01, SET-01, CONN-01 and AUTO-01, all passing live; the template card lost its `aria-label`, which axe refused (its name must hold its visible text).
- [ ] T027 Update the map in `CLAUDE.md`'s "Map of this app" only through a proposal to the maintainer; update `e2e/COVERAGE.md` totals
- [ ] T028 Gates of `quickstart.md`: typecheck, lint, unit, build, `pnpm e2e:coverage`, `pnpm qa:check`, the journeys, and the touch test

## Phase 10: Convergence

- [x] T029 Bring the journeys to SDK 2.1.0 and spec 006's rows, which their first full live run (2026-12-08) failed: AUTO-02 and AUTO-05 pick a day next month (the SDK's Schedule Task starts at noon today and refuses a past start), AUTO-05 types and clears the name (the SDK names an empty name only once typed in), and AUTO-04 clicks the Delete task inside the task's own row, by its exact name (the row is a button whose name ends in it) (`e2e/journeys/automations.journey.spec.ts`); TPL-05 picks its alert out of Next's route announcer, TPL-06 opens the Filters summary, TPL-04 stops at a failed build (`e2e/journeys/home.journey.spec.ts`); NAV-01, NAV-05, FIND-01, FIND-04 use the sidebar's button rows and NAV-01 checks the current one by colour (no `aria-current`), FIND-02 reads "by <owner>" (`e2e/journeys/navigate.journey.spec.ts`); ONB-06 refuses `PATCH …/api/user/v1/accounts/<username>`, where the SDK now saves the name, and ONB-03 and the journey's clean-up open the second admin's session, not the project's (the first admin's), and every test is asked on Home, not on the Profile page `settleAuth` ends on, within 90 s (`e2e/journeys/onboarding.journey.spec.ts`); SET-01 waits for "Page not found" (`e2e/journeys/settings.journey.spec.ts`). FIND-03 passes once spec 001's T082 lists the rest of the platform around an unreadable owner. Then run the journeys live, per FR-007, FR-010, FR-012 to FR-014 (fail live) Done: passed live on 2026-12-09: AUTO-01 to AUTO-06, NAV-01, NAV-03 to NAV-05, FIND-01 to FIND-04, TPL-01 to TPL-06, ONB-01 to ONB-08, and SET-01, SET-02, SET-03, SET-05, SET-07 and SET-08 (NAV-02 skips: the test platform has no credit account). FIND-04, TPL-04 and the onboarding journey needed reruns: one call to the platform each that the browser could not reach, and two test bugs fixed in between.
- [X] T030 Lists by owner, paged truthfully: `listProjects` in `lib/base/projects.ts` takes an owner and asks the platform with `username=`; `listSummaries` in `lib/base/list.ts` returns a page of one tab's projects, reading on until it has one or the platform's list ends; `useProjectList` in `lib/base/use-project-list.ts` keeps Mine and Shared with me apart, each with its own Show more; `app/platform/[tenantKey]/projects-home.tsx` and `components/home/home.tsx` follow. Unit tests in `__tests__/base-projects-list.test.ts`, and a FIND-05 checkpoint in `e2e/journeys/navigate.journey.spec.ts`, `e2e/coverage.json` and `e2e/COVERAGE.md` per FIND-05 (fails live: Shared with me's Show more added nothing three times on 2026-12-15) Done 2026-12-15: live, Mine came from one read of 20 with `username=`, Shared with me read the 492-project list to its end and showed 11 projects of other builders with no Show more, and Show more on Mine added 20 a press; FIND-05, FIND-02, FIND-03, PROJ-03, PROJ-04 and PROJ-16 pass.
- [X] T031 Name a failed read instead of going quiet: `useOrgSettings` and `useUserSettings` in `lib/iblai/metadata.ts` tell the read's failure from a save's; the project list, Home's recent projects (`components/home/home.tsx`), `components/settings/base-agent.tsx`, `components/settings/automations-page.tsx`, `components/projects/search-dialog.tsx` and `app/platform/[tenantKey]/projects/[projectId]/page.tsx` name it with a retry. NAV-07 and HOME-05 checkpoints in `e2e/journeys/navigate.journey.spec.ts` and `e2e/journeys/home.journey.spec.ts` per NAV-07, HOME-05 (fails live: placeholders without end, blank panels) Done 2026-12-15: a 500 on the settings read is named on Projects and Connectors after the SDK's own retries (about 32 s), Try again recovers with no false "No projects yet" on the way, and Home names a failed list; NAV-07 and HOME-05 pass.
- [X] T032 Search says when it shows only the first matches: `searchProjects` in `lib/base/search.ts` returns whether more match, `components/projects/search-dialog.tsx` says so (`messages/en.json`). Unit test in `__tests__/base-search.test.ts`, FIND-06 checkpoint in `e2e/journeys/navigate.journey.spec.ts` per FIND-06 Done 2026-12-15: "CRM" shows 20 results and "These are the first 20. Add a word to narrow the search."; FIND-06 passes.
- [X] T033 A member is offered only what a member may use: `components/platform/base-sidebar.tsx` lists Home and Profile with no New project for someone who is not an admin, and `app/platform/[tenantKey]/projects-home.tsx` keeps its New project for admins. NAV-06 checkpoint in `e2e/journeys/navigate.journey.spec.ts` per NAV-06 Done 2026-12-15: the member's sidebar reads Home, Profile, Notifications, Support; NAV-06 and M4 pass.
- [X] T034 The welcome dialog survives a failed save and opens on the account's name: `components/onboarding/onboarding-dialog.tsx` hides only when the read fails, retries the step that failed, and starts the name field from the account, writing nothing when it is unchanged. ONB-06 fails its last save too and ONB-09 is new, in `e2e/journeys/onboarding.journey.spec.ts` per ONB-06, ONB-09 (fails live: the dialog vanished on a 500) Done 2026-12-15: ONB-05, ONB-06 (the name save and the last save refused, each retried) and ONB-09 pass.
- [X] T035 Each Settings section under its own browser title, an unknown one under "Page not found": `generateMetadata` in `app/platform/[tenantKey]/settings/[[...section]]/page.tsx`; SET-01 checks each title in `e2e/journeys/settings.journey.spec.ts` per SET-01 Done 2026-12-15: "Platform · Settings · Base" to "Audit log · Settings · Base", an unknown section "Page not found · Base"; SET-01 and PROJ-12 pass.
- [X] T036 Add Connector for the admin: `components/settings/base-agent.tsx` reads the grants the SDK's connectors tab asks for from the platform (`/api/core/rbac/permissions/check/`) and hands them to `AgentSettingsProvider`, a failed read named; CONN-06 becomes a real test in `e2e/journeys/connectors.journey.spec.ts`, removing the connector it adds, per CONN-06 Done 2026-12-15: Add Connector shows for the admin; CONN-03, CONN-06 and CONN-08 are real tests and pass, each removing the connector it adds. The platform saves a custom connector without checking its address (spec.md Waiting on the Platform), so CONN-06 no longer claims the check.
- [X] T037 AUTO-04 waits for the delete to land and for the list to draw before it looks, and removes every "E2E task" a run left, in `e2e/journeys/automations.journey.spec.ts` per AUTO-04 (passed falsely on 2026-12-15: nine tasks left scheduled) Done 2026-12-15: AUTO-04 passes and left no E2E task: it removed the nine earlier runs had left.
- [X] T038 A template's project is named after the template: `useStartProject().start` and `createProject` in `lib/base/start-project.ts` and `lib/base/projects.ts` take a name, Home and Templates pass the template's. Unit test in `__tests__/base-projects.test.ts`, TPL-07 checkpoint in `e2e/journeys/home.journey.spec.ts` per TPL-07 Done 2026-12-15: TPL-07 passes: the project opens titled "Blog" or "Blog n".

## Dependencies

Setup → Foundational (T003 before T008, T010; T004 before T014; T005 before T013) → stories in
order of priority, each independent of the others after Foundational. US3's dialog (T017) must land
before any journey runs with an account whose onboarding is not done; T002 covers the shared ones.

## Parallel examples

- US1: T006 and T007 together, then T008–T010.
- US2: T012 beside T013's markup.
- After Foundational, US4, US5 and US6 touch separate pages and can run side by side.

## Implementation strategy

MVP is US1 (Home and templates). Then US2 and US3, which change every signed-in page; then the
SDK-hosted pages US4–US6.
