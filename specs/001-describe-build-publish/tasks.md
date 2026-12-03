---

description: "Task list for feature 001: Describe, Build, Publish"
---

# Tasks: Describe, Build, Publish

**Input**: Design documents from `/specs/001-describe-build-publish/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: required by the constitution: every spec journey has exactly one e2e test titled
`<ID> · …` (V, VI), written before its implementation and failing first, listed in
`e2e/coverage.json` and `e2e/COVERAGE.md`; `lib/base/*` gets unit tests.

**Organization**: tasks are grouped by user story; journeys run on the connected test platform
(`iblai.env` `PLATFORM`), which is never deleted; a run sweeps only the `E2E`-prefixed records it
made.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (US1–US5)

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: prove the platform can run Base at all, then prepare the repo

- [X] T001 Probe agents' machines on the connected test platform (the gate, research.md R-B0): write `scripts/probe-machine.mjs`, which reads `.env` (`IBLAI_ORG`, `IBLAI_USERNAME`, `IBLAI_API_KEY`, never printed), creates an agent named `E2E Base probe` with `enable_virtual_machine: true` and `virtual_machine_egress: "none"` (contracts/platform-endpoints.md rows "Create Base's agent" and "Set its machine and prompt"), sends one request asking it to run `nproc; free -m; df -h /workspace` through the platform's REST chat turn, prints only whether a real `execute` result came back, then uploads a small `text/plain` file through `…/chat/files/upload-url/` and asks the agent to `cat` it (research.md R-B8: the agent's model must accept `text/plain` and the file must reach the machine), and deletes the probe agent. Record the outcome under R-B0 and R-B8 in `specs/001-describe-build-publish/research.md`. No command result: stop the feature, add "Agents' machines" to Waiting on the Platform in `specs/001-describe-build-publish/spec.md`, and report. A refused or missing upload: switch R-B8 to its fallback before T031.
- [X] T002 [P] Widen the e2e ledger's title pattern to accept hyphenated journey IDs (`([A-Z][A-Z0-9]*-\d+|[A-Z]+\d+[a-z]?)`) in `e2e/coverage.mjs`, with a failing-first case for `BUILD-01 · …` in `__tests__/e2e-coverage.test.ts` (plan.md, gate conflict)
- [X] T003 [P] Make Base English only (constitution VIII): delete `messages/es.json`, `messages/fr.json` and `messages/zh.json`, reduce `i18n/config.ts` to `en`, drop the language-cookie reading in `i18n/request.ts`, pin the SDK's providers to English in `providers/iblai-providers.tsx`, and update `__tests__/i18n.test.ts`
- [X] T004 [P] Name the app Base: `name` in `package.json`, the title and description in `app/layout.tsx`, and `NEXT_PUBLIC_APP_NAME=Base` in `.env.example`
- [X] T005 Set the multi-org environment (research.md R-A1): `.env.example` documents `NEXT_PUBLIC_MAIN_TENANT_KEY=main` and no `IBLAI_API_KEY` for Base's runtime; in `.env.local` set only `NEXT_PUBLIC_MAIN_TENANT_KEY=main`, keeping every other line and printing none

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Base becomes multi-org, session-only and platform-scoped

**⚠️ CRITICAL**: no user story work begins until this phase is complete

- [X] T006 Going multi-org, routes (`/iblai-vibe-auth` → "Going multi-org", step 1): move the starter pages Base keeps (`profile/`, `account/`, `notifications/`, `admin/`, `layout.tsx`) from `app/(app)/` to `app/platform/[tenantKey]/` and make the layout's links platform-relative
- [X] T007 Going multi-org, providers (steps 2 and 5; research.md R-A1): in `providers/iblai-providers.tsx` pass `requestedTenant` from the route, hand the SDK's own `(tenant, saveRedirect)` to switching, send `onTenantMismatch` to `/start` unless a switch is in progress, and make `/` and `/sso-login*` public routes (`/start` is where sign-in returns, so it stays signed-in)
- [X] T008 [P] Going multi-org, platform helpers (research.md R-A2): `lib/iblai/tenant.ts` reads the route's key first in `resolveAppTenant()` (so `isTenantAdmin()` and its fifteen callers follow the URL) and adds `buildablePlatforms(tenants)` (`key !== "main" && is_admin`), with `__tests__/tenant.test.ts`
- [X] T009 [P] Going multi-org, sign-in return: `app/sso-login-complete/page.tsx` adds `onLoginSuccess` (writes `app_tenant`) and the landing guard that resets `/platform/<other>` to `/` through `safeRedirectPath` in `lib/iblai/auth-utils.ts`, with `__tests__/auth-utils.test.ts`
- [X] T010 [P] Going multi-org, the platform switch: turn on the SDK's Organizations item in `components/navbar/user-profile-button.tsx` (`showOrganizationsLink`), as the SDK ships it
- [X] T011 Remove the starter's single-org pieces (plan.md, "Removed from the starter"; constitution III): `app/(app)/page.tsx`, `app/(app)/agents/`, `app/setup/`, `components/setup/`, `app/api/admin/`, `lib/iblai/admin-client.ts`, the server helpers in `lib/iblai/platform.ts`, and `__tests__/platform.test.ts`, so that nothing in Base reads `IBLAI_API_KEY`
- [X] T012 Session-only metadata (research.md R-D2, R-D4): `lib/iblai/metadata.ts` reads another admin's per-user metadata through the session (`&username=<owner>`), writes one top-level key per PATCH, and its comment says organization metadata merges; `__tests__/metadata.test.ts` updated (skill `/iblai-vibe-user-metadata`)
- [X] T013 [P] Browser DM client `lib/base/dm.ts`: `dmFetch` with the session's DM token (`Authorization: Token …`), JSON and multipart bodies, and every refusal turned into a named error in Base's words (FR-027; contracts/platform-endpoints.md "Rules that hold for every row"), with `__tests__/dm.test.ts`
- [X] T014 [P] Admin gate `components/platform/admin-only.tsx` (skill `/iblai-vibe-admin`): a member of the platform in the URL sees that building there needs an admin and no project (FR-023)
- [X] T015 [P] Frame the hosting zone: `NEXT_PUBLIC_HOSTING_ZONE` (default `iblai.me`, documented in `.env.example`) read by `middleware.ts`, which appends `https://*.<zone>` to the SDK content policy's `frameSrc` (research.md R-C3)
- [X] T016 Bring the starter's e2e in line with the moved and removed pages: `e2e/auth.setup.ts`, `e2e/journeys/*.journey.spec.ts`, `e2e/coverage.json`, `e2e/COVERAGE.md`; and teach `e2e/create-accounts.mjs` a second admin account (BUILD-12), so `pnpm e2e:coverage` passes before the stories start
- [X] T017 Move Base to the OS shell (constitution IV; standing note 6dc24e56; maintainer's choice of 2026-12-02): `app/platform/[tenantKey]/layout.tsx` renders the SDK `SidebarProvider` → `PlatformSidebar` + `SidebarInset` as iblai/os does, with Projects, Profile and the admin items in the sidebar; the starter's `components/navbar/` top bar and drawer go where the SDK covers them; journeys D1, P1 and P2 and the ledger follow (`e2e/journeys/`, `e2e/coverage.json`, `e2e/COVERAGE.md`)

**Checkpoint**: Base signs in on any platform where the user is admin, under `/platform/[tenantKey]`

---

## Phase 3: User Story 1 - Build an app by describing it (Priority: P1) 🎯 MVP

**Goal**: an admin describes an app; Base's agent builds it; each finished version appears in the
preview a few minutes later

**Independent Test**: on the test platform, describe a one-page app, see version 1 in the preview,
ask for one change, see version 2

### Tests for User Story 1 ⚠️ (write first; they fail before implementation)

- [ ] T018 [P] [US1] Journeys BUILD-01 to BUILD-06 and BUILD-19 in `e2e/journeys/build.journey.spec.ts`, as the admin account
- [ ] T019 [P] [US1] Journeys BUILD-07 to BUILD-11, BUILD-13 and BUILD-18 (credits refused, request failed, version failed with Fix it, stop, leaving, validation, the 15-minute stop) in `e2e/journeys/build-failures.journey.spec.ts`
- [ ] T020 [P] [US1] Journeys BUILD-12 and BUILD-14 to BUILD-17 (another admin read-only, a member refused by the platform itself, 412 px, keyboard only, nothing changed on the platform) in `e2e/journeys/build-roles.journey.spec.ts`, with the member and the second admin accounts
- [ ] T021 [P] [US1] Unit tests for the US1 modules in `__tests__/base-setup.test.ts`, `__tests__/base-projects.test.ts`, `__tests__/base-versions.test.ts`, `__tests__/base-request.test.ts`, `__tests__/base-artifacts.test.ts` and `__tests__/base-hosting-preview.test.ts`

### Implementation for User Story 1

- [ ] T022 [P] [US1] Base's session-only starter in `starter/` (research.md R-B2; FR-012; skill `/iblai-vibe-ops-init`): copy iblai/base@1f340106's `skills/start/iblai-vibe-ops-init/assets/vibe-starter` app runtime (without `e2e/`, `__tests__/`, `.claude/`, `.codex/`, `.cursor/`), move `/setup`'s and the metadata reads' server routes onto the signed-in admin's session, delete `app/api/admin/`, and seed `?session=` under `sessionCacheKey(tenantKey, agentId)`
- [ ] T023 [US1] Pack the starter: `scripts/pack-starter.mjs` zips `starter/` into `public/base-starter.zip` with Node's own deflate (analysis F1: no system `zip` on a build machine), run from `predev` and `prebuild` in `package.json`; the build fails when the zip passes the cap of data-model.md `Version.artifactId`
- [ ] T024 [P] [US1] The agent's instructions in `lib/base/prompts.ts`: the system prompt and skill text from contracts/builder-agent.md, and the fixed "Fix it" and "Continue" requests (BUILD-09, BUILD-18)
- [ ] T025 [US1] Base on a platform in `lib/base/setup.ts` (research.md R-B0, R-B1; FR-010; BUILD-05): read `apps.base`; otherwise create the agent and write data-model.md `PlatformSetup.builderAgentId` before its settings; set the machine (`virtual_machine_egress: "none"`), prompt, `show_reasoning: true`, chat history on, memory off, `mentor_visibility: "viewable_by_tenant_admins"` with `allow_anonymous: false` (research.md R-B1) and an empty `allowed_file_upload_extensions`; create the private skill (`mentor` set; it needs no assignment); run the machine probe and write data-model.md `PlatformSetup.machineCheckedAt` only on a real command result; a platform without machines is told building is not available there (skills `/iblai-vibe-agent-create`, `/iblai-vibe-agent-setting`, `/iblai-vibe-agent-access`, `/iblai-vibe-agent-sandbox`, `/iblai-vibe-agent-virtual-machine`, `/iblai-vibe-agent-skills`, `/iblai-vibe-org-metadata`)
- [ ] T026 [US1] Projects in `lib/base/projects.ts` (research.md R-D1, R-D3, R-D4; skills `/iblai-vibe-project`, `/iblai-api-agent-session`): create the session, then the index (data-model.md `Project.name`, `Project.description`, `Project.shared`, `Project.mentors`), then the detail key (data-model.md `Project.sessionId`, `Project.slug`, `Project.request`), reading each write back; a failure between writes leaves a project shown as half-made
- [ ] T027 [US1] Versions in `lib/base/versions.ts` (research.md R-B4; FR-004; skill `/iblai-api-agent-history`): store each finished request as data-model.md `Version.n`, `Version.at`, `Version.summary`, `Version.files` and `Version.otherFiles` (files from the request's `write_file`/`edit_file` calls; "and other files" from `execute` results), and advance data-model.md `Project.latestVersion`
- [ ] T028 [US1] Archives in `lib/base/artifacts.ts` (research.md R-C5; no skill documents the artifact route): find the request's shared `.base/out/v<n>.zip`, read it with `GET …/artifacts/{id}/`, refuse one missing or over the cap of data-model.md `Version.artifactId`, and fail loudly when neither `binary_content` nor `binary_url` works
- [ ] T029 [US1] Preview deploys in `lib/base/hosting.ts` (research.md R-C1, R-C3, R-C6; FR-005, FR-006; skill `/iblai-api-hosting`): create the preview project on its first deploy with a generated subdomain, retried on 409 (data-model.md `Project.preview`); poll to done by the Version preview rule in data-model.md States; time out at 15 minutes; store data-model.md `Version.preview` with the build's error and last lines; record `ready_at - created_at`; set data-model.md `Project.latestReadyVersion`
- [ ] T030 [US1] Requests in `lib/base/request.ts` (research.md R-B5; FR-007, FR-008, FR-030): record data-model.md `Project.request` at start and end; stop at 15 minutes and show "Stopping…" until the request ends; offer Continue; guard leaving while the agent works or a typed request is unsent
- [ ] T031 [US1] The starter upload in `lib/base/upload.ts` (research.md R-B8; skill `/iblai-vibe-agent-chat`): fetch `public/base-starter.zip`, encode it as `base-starter.zip.b64.txt` (`text/plain`), and attach it to a project's first request with web-utils `useChatFileUpload` (data-layer `getFileUploadUrl`, the presigned upload, the file reference; contracts/platform-endpoints.md "The starter upload"); a 400 is named in Base's words and never retried as another type
- [ ] T032 [US1] Starting a project on `app/platform/[tenantKey]/page.tsx` with `components/landing/description-box.tsx`: the description checked as data-model.md `Project.description` requires, beside the box (BUILD-13), and before a builder's first request a line that building uses the platform's credits (BUILD-06)
- [ ] T033 [US1] The project page `app/platform/[tenantKey]/projects/[projectId]/page.tsx`: chat beside preview in `SidebarInset`, two views at 412 px (BUILD-15), read-only for another admin with who can continue it (BUILD-12), and the admin gate for a member (BUILD-14)
- [ ] T034 [US1] The chat pane `components/project/chat-pane.tsx` (skills `/iblai-vibe-agent-chat`, `/iblai-vibe-credit`, `/iblai-vibe-credit-exhaustion`): the SDK `<Chat>` on the project's session and Base's agent, seeded under `sessionCacheKey`; the running time and the platform's balance from `GET /dm/api/billing/account/` (BUILD-04); Stop and Continue; the SDK's 402 handling (BUILD-07)
- [ ] T035 [US1] The preview pane `components/project/preview-pane.tsx`: frame the latest ready version at data-model.md `Project.preview`, keep it while a newer one prepares, announce a ready version to screen readers (BUILD-02, BUILD-03), and say wherever the address shows that anyone with it can open it (FR-015)
- [ ] T036 [US1] The version list `components/project/version-list.tsx`: each version's summary, files and state; for a failed one the reason, the build's last lines and Fix it (BUILD-09); a request with no archive says the agent could not build this time, with a retry
- [ ] T037 [US1] The strings of US1 in `messages/en.json` (constitution VIII)

**Checkpoint**: describe → versions in the preview, on the test platform

---

## Phase 4: User Story 2 - Publish the app (Priority: P2)

**Goal**: a ready version goes live at an address the builder chooses; later changes follow; the
app can be taken down

**Independent Test**: with a project that has a ready version, publish it, sign in at its address,
publish a later version, take it down

### Tests for User Story 2 ⚠️

- [ ] T038 [P] [US2] Journeys PUB-01 to PUB-09 in `e2e/journeys/publish.journey.spec.ts`; PUB-09 with the member account
- [ ] T039 [P] [US2] Unit tests for publishing and taking down in `__tests__/base-hosting-publish.test.ts`

### Implementation for User Story 2

- [ ] T040 [US2] Publish in `lib/base/hosting.ts` (research.md R-C1, R-C3; FR-016, FR-019, FR-020; skills `/iblai-api-hosting`, `/iblai-vibe-ops-deploy`): check the address against data-model.md `Project.published` (its subdomain rule and reserved labels) before sending; deploy the chosen version's archive to the published project; put a 409 "already in use" beside the field; allow one publish at a time; store `Project.published`
- [ ] T041 [US2] Take down in `lib/base/hosting.ts` (research.md R-C4; FR-018; skill `/iblai-api-hosting`): `DELETE …/deployment/{pk}/` on the published project only, then set data-model.md `Project.published` to `null`
- [ ] T042 [P] [US2] `components/project/publish-dialog.tsx`: the address with a suggestion from the project's name, errors beside the field, progress, then live with its address as a link (PUB-01 to PUB-04, PUB-07, PUB-08)
- [ ] T043 [P] [US2] `components/project/take-down-dialog.tsx`: one confirmation, asked the same way wherever taking down is offered (FR-018)
- [ ] T044 [US2] Changes not published on `app/platform/[tenantKey]/projects/[projectId]/page.tsx`: shown when `Project.published.version` is behind `Project.latestReadyVersion` (data-model.md), with Publish changes (PUB-05)
- [ ] T045 [US2] The strings of US2 in `messages/en.json`

**Checkpoint**: the core loop closes: describe → version → publish

---

## Phase 5: User Story 3 - Come back to any project (Priority: P3)

**Goal**: every project on the platform, newest first, with its state; any one opens where it was
left

**Independent Test**: with projects in each state, the list shows each one correctly and opens each

### Tests for User Story 3 ⚠️

- [ ] T046 [P] [US3] Journeys PROJ-01 to PROJ-09 in `e2e/journeys/projects.journey.spec.ts`; PROJ-06 with the member account
- [ ] T047 [P] [US3] Unit tests for listing in `__tests__/base-projects-list.test.ts`

### Implementation for User Story 3

- [ ] T048 [US3] Listing in `lib/base/projects.ts` (research.md R-D1; FR-021; skills `/iblai-vibe-project`, `/iblai-vibe-user-metadata`): the admin list (`shared=true`, `sort=-updated_at`, `limit`/`offset`) kept to rows whose data-model.md `Project.mentors` include Base's agent; each detail read from its owner (data-model.md `Project.owner_username`, `Project.created_at`, `Project.updated_at`); each state by data-model.md States, a request over 25 minutes old reading as ended
- [ ] T049 [US3] `components/projects/project-list.tsx`: name, latest version and when, and state; paging, or what it left out; the empty state with the description box; a failed load named with a retry, never an empty list (PROJ-01 to PROJ-04, PROJ-07, PROJ-09)
- [ ] T050 [US3] The list on `app/platform/[tenantKey]/page.tsx`, above the description box, following the platform switch (PROJ-05) and holding after a reload (PROJ-08)
- [ ] T051 [US3] The strings of US3 in `messages/en.json`

**Checkpoint**: builders come back to their projects

---

## Phase 6: User Story 4 - Check a version at every size and page (Priority: P4)

**Goal**: widths, pages, refresh, a tab of its own, and sign-in there

**Independent Test**: with a ready two-page version, switch widths, open the second page, refresh,
open it in a new tab, sign in from the preview

### Tests for User Story 4 ⚠️

- [ ] T052 [P] [US4] Journeys PREV-01 to PREV-05 in `e2e/journeys/preview.journey.spec.ts`

### Implementation for User Story 4

- [ ] T053 [P] [US4] A version's pages in `lib/base/pages.ts`: routes from the archive's `app/**/page.tsx` entries, read from the zip's central directory with the browser's own APIs, with `__tests__/base-pages.test.ts`
- [ ] T054 [US4] `components/project/preview-toolbar.tsx`: desktop, tablet and phone widths with the current one marked; the version's pages and a typed path; refresh; open in a new tab at the preview address (PREV-01 to PREV-04)
- [ ] T055 [US4] Sign-in from the preview in `components/project/preview-pane.tsx` (research.md R-A4; FR-014): on the framed app's `{authExpired: true}` message, open the version in its own tab with a one-line notice (PREV-05)
- [ ] T056 [US4] The strings of US4 in `messages/en.json`

**Checkpoint**: a version can be checked the way its users will see it

---

## Phase 7: User Story 5 - Start from base.iblai.me (Priority: P5)

**Goal**: a visitor describes an app before signing in, and finds it waiting after

**Independent Test**: signed out, type a description, sign in as the test platform's admin, find
it waiting in a new project

### Tests for User Story 5 ⚠️

- [ ] T057 [P] [US5] Journeys START-01 to START-04 in `e2e/journeys/start.journey.spec.ts`, signed out and as an account whose only platform is `main`

### Implementation for User Story 5

- [ ] T058 [P] [US5] The signed-out description in `lib/base/draft.ts` (research.md R-A3): one `sessionStorage` key, read and removed once after sign-in, with `__tests__/base-draft.test.ts`
- [ ] T059 [US5] The landing page `app/page.tsx`: what Base does and the description box, public and under its own title (START-01); Start saves the draft and signs in with the return path `/start` (START-02)
- [ ] T060 [US5] `app/start/page.tsx` (research.md R-A2, R-A5; skill `/iblai-vibe-auth`; no skill documents the free-plan redirect): read the draft; one buildable platform → a new project there with the description waiting; several → a choice that never offers `main` (START-03); none → the free-plan offer with the sign-in-email reminder (START-04); no draft after a sign-in in another tab → say why
- [ ] T061 [US5] The strings of US5 in `messages/en.json`

**Checkpoint**: all five stories work on their own

---

## Phase 8: Polish & Cross-Cutting Concerns

- [ ] T062 [P] Bring `AGENTS.md` (the map, the invariants: no `IBLAI_API_KEY`, organization metadata merges, the routes, `lib/base/`, `starter/`) and `README.md` (the workspace's app README shape) up to date for Base
- [ ] T063 Run the gates from `package.json` and fix any failure at its root: `pnpm typecheck`, `rtk proxy ./node_modules/.bin/oxlint --max-warnings 0`, `pnpm test`, `pnpm build`, `pnpm test:e2e` on the test platform, `pnpm e2e:coverage`, `pnpm qa:check`
- [ ] T064 The whole-app touch test (`/iblai-vibe-ops-test` → "The whole app, headless"): driven live through `npx @playwright/cli@latest`, headless Chrome, one command at a time, at desktop width and 412 px, alignment measured with `getBoundingClientRect`; findings go to `specs/001-describe-build-publish/qa/`
- [ ] T065 Walk `specs/001-describe-build-publish/quickstart.md` end to end on the test platform and record the run there (build, browser, counts, the probe result); sweep the run's `E2E`-prefixed agents, projects and hosting projects, never the platform
- [ ] T066 Before a release, `/speckit-qa` over the feature into `specs/001-describe-build-publish/qa/`; its answers come back through `/speckit-converge`

---

## Dependencies & Execution Order

### Phase Dependencies

- **T001 gates everything**: no machine result, no feature (research.md R-B0)
- **Setup (Phase 1)**: T002–T005 in parallel after T001
- **Foundational (Phase 2)**: after Setup; blocks every story
- **US1 (Phase 3)**: after Foundational
- **US2, US4**: need a ready version, so after US1
- **US3**: after US1 (projects to list); independent of US2 and US4
- **US5**: after Foundational and US1's project creation (T026, T032)
- **Polish (Phase 8)**: after the stories in scope

### Within Each User Story

- Journeys and unit tests first, failing
- `lib/base/*` before the components that use them
- Strings with each story, never after

### Parallel Opportunities

- T002, T003, T004 (different files)
- T008, T009, T010, T013, T014, T015 (different files)
- US1: T018–T021 together; then T022 and T024 together
- US2: T038, T039 together; T042, T043 together
- US3, US4 and US5 can run side by side once US1 is done

## Parallel Example: User Story 1

```bash
# The failing tests first, together:
Task: "Journeys BUILD-01 to BUILD-06 and BUILD-19 in e2e/journeys/build.journey.spec.ts"
Task: "Journeys BUILD-07 … BUILD-18 in e2e/journeys/build-failures.journey.spec.ts"
Task: "Journeys BUILD-12, BUILD-14 to BUILD-17 in e2e/journeys/build-roles.journey.spec.ts"
Task: "Unit tests for the US1 modules in __tests__/base-*.test.ts"

# Then the two independent pieces, together:
Task: "Base's session-only starter in starter/"
Task: "The agent's instructions in lib/base/prompts.ts"
```

## Implementation Strategy

### MVP First (User Story 1 Only)

1. T001: the probe passes on the test platform
2. Setup and Foundational: Base is multi-org and session-only
3. US1: describe → versions in the preview
4. **Stop and validate**: BUILD journeys pass on the test platform

### Incremental Delivery

1. US1 → the MVP (validate)
2. US2 → the core loop closes with Publish
3. US3 → the projects list
4. US4 → the preview controls
5. US5 → the public landing page
6. Polish, then `/speckit-qa` before the release

## Notes

- A task names its files; a change touches only those.
- Journeys that build or publish take minutes and spend the test platform's credits.
- Never delete the test platform; sweep only the `E2E`-prefixed records a run made.
- Rei commits; leave the tree uncommitted at each checkpoint and say what changed.
