# Tasks: Apps Start From ibl.ai's Base Skills, Not a Starter Base Ships

**Input**: Design documents from `specs/007-base-skills-start/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/agent-instructions.md, quickstart.md

**Tests**: required. The constitution (V) asks for a unit test per changed module and a journey checkpoint titled `<ID> · …` for every acceptance scenario. Ledger: `e2e/coverage.json` and `e2e/COVERAGE.md`.

## Format: `[ID] [P?] [Story] Description`

## Phase 1: Setup

- [X] T001 Run `rg -n 'starter|STARTER_UPLOAD|starterFile|StarterProblem|pack-starter' -g '!specs/**' -g '!node_modules/**'` and save the hit list to `/tmp/base-007/starter-refs.txt` (research.md R6), so every reference is accounted for by a task below.

---

## Phase 2: Foundational (blocks US1 and US2)

- [X] T002 [P] Rewrite the unit tests for the agent's instructions in `__tests__/base-prompts.test.ts`. Assert every obligation in `contracts/agent-instructions.md`:
  - the clone of `https://github.com/iblai/base` into `/workspace/.cache/base` and its sparse set;
  - the stop on a failed fetch;
  - kept files winning;
  - `/workspace/.cache/kept`;
  - `.base/deleted`;
  - the removal list;
  - no install, no build, no token, the network rule;
  - the hand-over;
  - the machine-check request printing `base-machine-<nonce> skills=<n>`;
  - in `SKILL_TEXT`: the `.env.production` pin and the three token-free route rows.

  Also assert that no string contains `base-starter.zip.b64.txt`. Expect it to fail before T004.
- [X] T003 [P] Update `__tests__/base-setup.test.ts`:
  - `agentSettings(...).virtual_machine_egress` is `"public"` (data-model.md BuilderAgent settings);
  - a new `checkResult(frames, nonce)` returns `ok` for `base-machine-<nonce> skills=166`, `skills` for `skills=0` or for a command result without the nonce, and `none` when no `execute` result exists (data-model.md "Setup failures");
  - `ensureBase` re-runs the check when `builderVersion` differs even with `machineCheckedAt` set (data-model.md `PlatformSetup.machineCheckedAt`, `PlatformSetup.builderVersion`).
- [X] T004 Rewrite the instructions in `lib/base/prompts.ts` per `contracts/agent-instructions.md`:
  - `systemPrompt(platformKey, skill)` gets steps 0–6 and the rules;
  - `FETCH` is the R3 clone command;
  - `RESTORE` lays out from `/workspace/.cache/base/skills/start/iblai-vibe-ops-init/assets/vibe-starter`, sets kept files aside in `/workspace/.cache/kept` and removes the R4 list;
  - `SKILL_TEXT` holds Base's rules only (pin, token-free admin calls, pointer to the `iblai-vibe-*` skills, look and text rules);
  - `machineCheckRequest(nonce)` asks for the clone plus `echo base-machine-<nonce> skills=$(find … -name SKILL.md | wc -l)`;
  - `STARTER_UPLOAD` is deleted.

  Make T002 pass.
- [X] T005 Update `lib/base/setup.ts`:
  - `virtual_machine_egress: "public"`;
  - export `checkResult` and replace `ranCommand` with it;
  - add `SkillsUnreachable` next to `MachineUnavailable`;
  - in `ensureBase`, re-run `checkMachine` whenever the saved `builderVersion` differs (data-model.md `PlatformSetup.builderVersion`), and write `machineCheckedAt` only on `ok` (data-model.md `PlatformSetup.machineCheckedAt`);
  - update the file's header comment to research.md R5.

  Make T003 pass.

**Checkpoint**: `pnpm test` passes for prompts and setup.

---

## Phase 3: User Story 1 — A first message is only what the builder wrote (P1) 🎯 MVP

**Goal**: no attachment; the agent fetches the skills and builds from them.

**Independent Test**: start a project. There is no attachment, and a version that builds comes back (SEED-01 to SEED-05).

- [X] T006 [US1] Remove the starter upload from `components/project/chat-pane.tsx`: drop `useChatFileUpload`, `starterFile`, `starterRefusal` and the effect that attaches the file. The description alone waits in the composer.
- [X] T007 [P] [US1] Delete `lib/base/upload.ts` and `__tests__/base-upload.test.ts`. Remove `StarterProblem` from `components/platform/use-error-text.ts`.
- [X] T008 [P] [US1] In `messages/en.json`:
  - remove `Project.starter.*`;
  - change `Project.ready` to "Your description is in the chat below. Send it to start building.";
  - add `Setup.skillsUnreachable` ("Base’s builder can’t reach ibl.ai’s skills on this platform, so it can’t build here yet.").

  Map `SkillsUnreachable` to it in `components/platform/use-error-text.ts`.
- [X] T009 [US1] Update the build journeys:
  - remove `starterChip` from `e2e/journeys/build-helpers.ts`;
  - in `e2e/journeys/build.journey.spec.ts`, retitle BUILD-01 and assert no `[data-testid="attachment-chip"]`;
  - in `e2e/journeys/start.journey.spec.ts`, assert the new ready text;
  - check `projects`, `preview`, `publish` and `build-roles` for the old text and update them.
- [X] T010 [US1] Add `e2e/journeys/seed.journey.spec.ts` with:
  - **SEED-01**: the composer and the sent message have no attachment;
  - **SEED-02**: the chat shows an `execute` call holding `github.com/iblai/base`, and a version is handed over;
  - **SEED-03**: the version opens in the preview;
  - **SEED-04**: a second request keeps the first one's file;
  - **SEED-05**: a template's first message is the template prompt alone.

  Use `BUILD_MS` timeouts and the helpers in `e2e/journeys/build-helpers.ts`.

**Checkpoint**: SEED-01 to SEED-05 pass in the PR e2e run.

---

## Phase 4: User Story 2 — Setting Base up lets the agent reach ibl.ai's skills (P1)

**Goal**: the network and the check are in place, and failure is loud.

**Independent Test**: setup on the test platform passes the check. A stubbed failed check shows `Setup.skillsUnreachable` (SEED-06 to SEED-08).

- [X] T011 [US2] Show `SkillsUnreachable` where setup failures already show: the project home's setup state in `app/platform/[tenantKey]/projects-home.tsx` and any `useErrorText` caller of `MachineUnavailable`, found with `rg -n MachineUnavailable components app`. No build starts after it.
- [X] T012 [US2] Add to `e2e/journeys/seed.journey.spec.ts`:
  - **SEED-06**: after setup, organization metadata `apps.base.machineCheckedAt` is newer than the run's start, and `builderVersion` equals the app's current one;
  - **SEED-07**: seed `apps.base.builderVersion` with an old value, open Base, and see setup run again before the composer opens;
  - **SEED-08**: route the chat socket's check reply to a result without the nonce (page.routeWebSocket), and see the `Setup.skillsUnreachable` text with no composer.

**Checkpoint**: SEED-06 to SEED-08 pass.

---

## Phase 5: User Story 3 — Base ships no starter (P2)

**Goal**: no starter in Base.

**Independent Test**: `/base-starter.zip` is 404 and no pack step runs (SEED-10).

- [X] T013 [US3] Delete `starter/`, `scripts/pack-starter.mjs`, `__tests__/pack-starter.test.ts` and `public/base-starter.zip`.
- [X] T014 [US3] In `package.json`, drop `node scripts/pack-starter.mjs` from `predev` and `prebuild`, and the `--ignore-pattern 'starter/**'` from `lint`. Remove `starter/**` from `tsconfig.json` `exclude` and the starter lines from `.gitignore`.
- [X] T015 [P] [US3] Fix the comments that point at the old starter: `components/platform/base-sidebar.tsx` and `lib/base/templates.ts`. Templates still read as briefs for the agent, now "on ibl.ai's base skills".
- [X] T016 [US3] Add **SEED-10** to `e2e/journeys/seed.journey.spec.ts`: `GET /base-starter.zip` answers 404.

**Checkpoint**: `pnpm build` runs with no pack step; T001's hit list is empty outside `specs/`.

---

## Phase 6: User Story 4 — Projects started with the upload keep working (P2)

**Goal**: older projects build again.

**Independent Test**: a project started with the upload takes a request and keeps its change (SEED-11).

- [X] T017 [US4] Add **SEED-11** to `e2e/journeys/seed.journey.spec.ts`. Open a project the e2e account built before this feature (the newest one whose `base:version:<id>:1` predates the run's builder version), send "Add a line 'still here' to the home page", and check that the new version's archive holds the earlier pages and the change. If no such project exists on the platform, mark it `test.skip` with that reason; never a fake pass.

---

## Phase 7: Polish & Cross-Cutting

- [X] T018 [P] Mark spec 001 superseded:
  - in `specs/001-describe-build-publish/spec.md`, BUILD-01's "Base's starter attached" and the no-network line → "Superseded by spec 007";
  - in `specs/001-describe-build-publish/research.md`, R-B1 "Egress `none`" and R-B8 → "Superseded by spec 007 R2–R3".
- [X] T019 [P] Update this repo's `CLAUDE.md` map only by proposing lines to the user (never written unprompted): `starter/` and `public/base-starter.zip` are gone, and the agent fetches `iblai/base`. Proposed in the report of 2026-12-08; `AGENTS.md` unchanged.
- [X] T020 Add SEED-01 to SEED-08, SEED-10 and SEED-11 to `e2e/coverage.json` and `e2e/COVERAGE.md`, and drop the starter-upload checkpoints and source files. Run `pnpm e2e:coverage` (≥ 95%).
- [X] T021 Run the gates: `pnpm typecheck`, `rtk proxy ./node_modules/.bin/oxlint --max-warnings 0`, `pnpm test`, `pnpm build` (with the dev server stopped first, or in a separate output dir), and the seed, build, start and preview journeys in the background with `--no-deps`. Record which journeys ran and their results in the final report.
  - 2026-12-07: typecheck, oxlint, `pnpm test` (174), `pnpm e2e:coverage` (100%) and `pnpm build` pass. The build journey passed 13 of 13 (run 9) and the start journey 5 of 5 (run 10). Runs 10–12 failed on the platform ("The platform didn’t answer", "Couldn’t reach the platform"); the preview and seed journeys then passed 13 of 13 (run 13).
- [X] T022 Walk `quickstart.md` sections 1–5, then tick this file.
  - 2026-12-07: sections 2–5 pass. Section 1's only hits are `AGENTS.md` lines 18 and 112, left to T019's proposal.

---

## Phase 8: What the first live runs caught (research.md R8)

**Goal**: a project's second request lays the app out, changes it and hands it over, and the journeys check what the chat and the platform really show.

**Independent Test**: SEED-11, and the build journey's BUILD-03 and SEED-04 (each a second request), pass live.

- [X] T023 [P] Fix the journeys the first live run caught:
  - SEED-02 opens the SDK's folded "Used N tools" record before looking for the clone (`openToolCalls` in `e2e/journeys/build-helpers.ts`);
  - SEED-04 counts the session's saved replies that fetched the skills (`repliesThatFetched`), since a reloaded chat shows no tool calls;
  - SEED-08 and SEED-01 stub the chat socket on a page of their own (`stubPage`), because Playwright never removes a WebSocket route. SEED-01 routes it before the chat opens its socket;
  - BUILD-02, BUILD-03, SEED-11 and the preview journey's first build wait through `versionReady`, which fails at once, in Base's words with the build's last lines, when a version doesn't build, a request ends without one, or the platform fails while preparing it (run 3 waited 13 minutes past a type error in the agent's code; runs 10 and 11's preview journey 20 minutes past a refused deploy and "The platform didn’t answer");
  - SEED-04 and SEED-11 check the new version's archive (`keepsEarlierChanges`): every file an earlier version changed is byte for byte as the version before left it, unless this request changed it again, and the new text is there. An app that signs in shows nothing in the frame (PREV-05), so run 4's frame check could never pass;
  - SEED-11 asks for a line of its own each run (`still here <time>`). Asked again, a line already there changes nothing and makes no version (run 5).
- [X] T024 [US4] In `lib/base/prompts.ts`, have `LAY_OUT` rename a root-owned `/workspace/app` in place to `/workspace/node_modules`, and move `HAND_OVER_PATH` to `/workspace/.cache/out/app.zip` (research.md R8, contracts/agent-instructions.md steps 2 and 5).
- [X] T025 [US4] In `lib/base/versions.ts`, count a command on `/workspace/.cache/out` as Base's own, and read a version from a share of `/workspace/.cache/out/*.zip` as well as `/workspace/.base/out/*.zip`.
- [X] T026 [P] [US4] Tests:
  - `__tests__/base-prompts.test.ts` asserts that the aside sits beside `/workspace/app` under a name the platform never keeps, and that the zip is under `/workspace/.cache`. It also runs the lay-out on a kept app that isn't the agent's own;
  - `__tests__/base-versions.test.ts` reads a share of either path.
- [X] T027 [US4] Rerun SEED-11 and the build journey live. SEED-11 passed in run 6 (version 3 of a project started with the uploaded starter). The build journey passed 13 of 13 in run 9; BUILD-03's second request is the one that renames the kept app aside.

---

## Dependencies & Execution Order

- **Setup (T001)** → **Foundational (T002–T005)** → US1 and US2. US2 needs T005; US1 needs T004.
- **US3 (T013–T016)** can start after T006–T007. Nothing imports the starter by then.
- **US4 (T017)** after US1.
- **Polish** last; T021–T022 wait on Phase 8, whose second request the journeys run.

## Parallel Opportunities

- T002 and T003 (different test files).
- T007 and T008 after T006.
- T015 alongside T013–T014.
- T018 and T019 anytime.

## Implementation Strategy

1. **MVP:** T001–T010, US1. A project starts with no attachment and builds from the fetched skills.
2. **Add US2** (loud setup failure), then US3 (delete the starter), then US4 (older projects).
3. **Gates and journeys** in the background. Report the e2e runs relied on.

---

## Phase 9: Convergence

- [X] T028 CRITICAL: run `/iblai-vibe-ops-test`'s touch test on what 007 changed, live and headless on Chrome through `npx @playwright/cli@latest` (setup's check on the project home, a new project's composer and sent first message with nothing attached, desktop and phone width, the console), and record it in this file per Constitution V (missing)
  - Done 2026-12-08, live on the test platform, headless Chrome 158 (`HeadlessChrome/158.0.0.0`) driven one command at a time through `npx @playwright/cli@latest`. Signed in from the e2e admin's saved state, with a desktop-link guard and `redactUrlParams: ["data"]`.
    - **Setup's check (desktop, 1440 × 900):** `apps.base.builderVersion` was set to `e2e-old`, as SEED-07 does. Home's status read "Checking that Base’s agent can fetch ibl.ai’s skills here…". The check passed, saved the current builder version, and the project opened.
    - **Composer and first message:** the composer held the description alone, with 0 attachment chips, and the status line read "Your description is in the chat below. Send it to start building. Building uses this platform’s credits." Send emptied the composer with nothing attached. The status read "Working · 0:16" with Stop. The chat's first tool call was the clone of `https://github.com/iblai/base` into `/workspace/.cache/base`. After about 11 minutes the polite region announced "Version 1 is ready.", and the vibe-starter's page showed in the preview.
    - **Phone (412 × 915, touch, mobile):**
      - The project opened in a second tab mid-request, with the Chat and Preview tabs. It said "The agent is working on this project in another tab."
      - Home: the box spans 33–379 px, and Start building ends on the box's right edge.
      - The ready project's Preview tab showed Version 1, its address, Versions (1), Publish and the site.
      - Every page had 0 px of sideways overflow, at both widths.
    - **Console:** no React, hydration or app errors and no warnings in either session. The only errors are platform refusals: the SDK's `getAccountBillingInfo` gets 400 "No credit account supported for this platform." (older than 007; one failure, three lines). Setup's `agent-skills` POST gets a 400 when the skill exists from an earlier setup, which setup then PATCHes (designed).
    - Screenshots: `/tmp/base-007/touch/out/t028-*.png` (not kept in the repo).
- [X] T029 Show a request whose skills fetch failed as failed in Base's words, with nothing changed and the request ready to send again (today the agent's "I could not fetch ibl.ai's skills" ends as `finished` with no notice: `lib/base/versions.ts` skips the clone, and `ended()` in `components/project/workspace.tsx` finds no files) per Edge Cases: GitHub is unreachable or slow for one request (partial)
  - Done 2026-12-08:
    - `readTurn` now reports `fetchFailed` when the last clone of `iblai/base` ends `[Command failed with exit code N]` or `[Command timed out before completing]`.
    - `ended()` then records the request as `failed`. The status bar says "The request failed: the agent couldn’t fetch ibl.ai’s skills, so it ended without a new version." with Try again.
    - The lay-out also refuses to run without a fetched starter.
    - Unit tests: `base-versions`, `base-prompts`. SEED-12 (stubbed) passed in runs 15 and 16.
- [X] T030 Let files the project never touched come from the starter fetched that request (the platform keeps up to 20 of the lay-out's starter copies each request, `LAY_OUT` lays every kept file over the new starter, and the system prompt's "nothing else is" kept is not what the platform does) per Edge Cases: ibl.ai's base repository changes between requests (partial)
  - Done 2026-12-08 (research.md R9):
    - The lay-out records each starter file's hash in `.base/starter.json`; a kept file still matching it gives way to the starter fetched now.
    - It reads the record and hashes before setting the app aside, and puts the app back on a later failure.
    - The system prompt holds no braces (the platform turns them into parentheses) and now says that what a command writes may not be kept.
    - Live, run 16 (20/20): build project 317's second request kept its 12 changed files and superseded 16 unchanged starter copies; BUILD-03 and SEED-04 passed. SEED-11's pre-007 project 279 kept all 30 files with no record and built.
- [X] T031 Move the platform pin in `contracts/agent-instructions.md` from the private skill to the system prompt's step 4, where `lib/base/prompts.ts` and `__tests__/base-prompts.test.ts` have it (the skill text is shared by every platform) per plan: contracts/agent-instructions.md (contradicts)
  - Done 2026-12-08: the pin is a bullet of step 4 and gone from the private skill. The data model's skill row and research.md R6 say the same. The skill test's title no longer claims the pin.
- [X] T032 Bring `Setup.skillsUnreachable` back to T008's text, or word its added sentence ("Ask ibl.ai to let its agents’ machines reach the internet.") so it also fits GitHub being down, per T008 (unrequested)
  - Done 2026-12-08: "… so it can’t build here yet. Try again in a few minutes; if it still can’t, ask ibl.ai to let its agents’ machines reach GitHub." It keeps a next step, like `Setup.unavailable`, and fits both causes. data-model.md carries the new text. SEED-08 matches the unchanged first sentence.
- [x] T033 Let a template start a project when its owner already has three by that name: on a name refusal, `createProject` in `lib/base/projects.ts` reads the owner's matching names (the platform's `?search=`, every page) and takes the next free number. Drop the unused `taken` argument from `createProject` and `useStartProject().start`. Test in `__tests__/base-projects.test.ts`, then rerun SEED-05 live, per SEED-05 (fails live: the test admin holds three Blog projects, and the third refusal ends Use Blog with “The platform didn’t accept that.”) Done: the paged names and every refusal in `__tests__/base-projects.test.ts`; SEED-05 passed live in the full run of 2026-12-08 (10.0 s; its project took the next free number).
- [ ] T034 Bring the build-roles journey to 007, which the full run of 2026-12-08 caught (only the build, seed, start and preview journeys had run since T024):
  - BUILD-23 expects the hand-over under `/workspace/.base/out/`; T024 moved it to `/workspace/.cache/out/app.zip`.
  - BUILD-17 waits for the old starter's exact "What is this app called?"; the agent now words the vibe-starter's first-run screen for its app ("What is this help desk called?"). Match the screen by its shape: a heading ending "called?", a text box, Continue, then a step that offers to create an agent. Wait for the version with `versionReady`, which stops at a failed request: on 2026-12-09 the platform's machine crashed under it, Base named the crash, and the test still waited out its 20 minutes.
  - SEED-11 skipped: it looked only at the newest 50 projects, and the platform never moves a project's `updated_at`, so the index runs by creation and every pre-007 project is now further back. Page back until one with a version turns up (its owner's records say which).
  - BUILD-12 counted the second admin's welcome dialog, whose Continue is its own: the onboarding journey resets that account and, stopped early, left it unanswered. Mark the account onboarded first.
- [x] T035 Name a request whose agent's machine crashed as that, not as a failed fetch: `readTurn` in `lib/base/versions.ts` notes a tool result saying the machine is unavailable, and `ended` in `components/project/workspace.tsx` names it with Try again (`messages/en.json`, `components/project/status-bar.tsx`). Unit test in `__tests__/base-versions.test.ts`, and a SEED-13 checkpoint in `e2e/journeys/seed.journey.spec.ts` with the platform's own words, per Edge Cases (fails live: on 2026-12-08 the machine crashed under BUILD-02's clone, “the virtual machine is currently unavailable (it crashed and could not be restarted for this chat)”, and Base said it couldn't fetch ibl.ai's skills) Done: the crashed result in `__tests__/base-versions.test.ts`; SEED-13 passed live in the rerun of 2026-12-09.
