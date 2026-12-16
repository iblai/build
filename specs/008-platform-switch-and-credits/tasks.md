---

description: "Tasks for 008-platform-switch-and-credits"
---

# Tasks: Switching Platforms and Running Out of Credits, the SDK's Latest Way

**Input**: Design documents from `specs/008-platform-switch-and-credits/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: required. Constitution V and the repo's rules ask for one journey per acceptance ID
(titled `<ID> · …`, listed in `e2e/coverage.json`) and unit tests for new `lib/` modules; tests are
written first and must fail before the change they cover.

**Decisions**: the maintainer answered FR-009, FR-018 and the handler's shape on 2026-12-10
(plan.md, "Decisions"): the picker opens at once, the SDK moves to 3.6.0, and the handler and the
follower are iblai/base#323's. T003, T006, T007, T014, T015, T020, T021, T023, T025–T027 and T029
were rewritten for them.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: the user story (US1–US5 in spec.md)

---

## Phase 1: Setup

- [X] T001 [P] Add `Project.switchedElsewhere` ("You switched to {platform} in another tab.") and `Project.goThere` ("Go", the button beside that line) to `messages/en.json`, typographic `’`, "platform" only (FR-014, FR-019)
- [X] T002 [P] Add every new journey ID (SWITCH-01–SWITCH-13, CRED-01–CRED-16) to `e2e/coverage.json` and `e2e/COVERAGE.md`, mapping K10 → CRED-01, M6 → CRED-13, M7 → CRED-14 (their old entries go when T028/T030 move them)

---

## Phase 2: Foundational

**⚠️ No user story starts before this phase is done.**

- [X] T003 Bump `@iblai/iblai-js` to 3.6.0, the vibe-starter's pin (FR-018): `pnpm add @iblai/iblai-js@3.6.0 --ignore-scripts` (a bare `^3.6.0` resolves 3.12.0) and the starter's `pnpm-workspace.yaml` (its floors and comments for web-utils 3.2.0, web-containers 2.6.0, data-layer 2.4.0); fix what `pnpm typecheck` names; `pnpm test`, the lint, `pnpm build`; then every journey on the saved sign-ins (`--no-deps`) before Phase 3, the four password sign-ins (START-02, BUILD-17, PUB-04, PREV-05) only with the maintainer's go-ahead (`smooth show dec19305`). `/iblai-vibe-ops-upgrade`'s skills refresh is not part of it: Base's `.claude/skills` holds only the speckit commands — run 2026-12-10 on 3.6.0: 150 passed, 11 failed, none on the SDK: three "Couldn’t reach the platform" (BUILD-09, HOME-03, the publish journey's setup), one 15-minute stop (BUILD-02), three hosting refusals (TPL-04, PREV-01, SEED-11: the platform answers `{"file":["No file was submitted."]}` to an upload the browser sends whole, rerun twice), and four list journeys with no ready project on the first page (LOOK-16, FIND-02, PROJ-02, PROJ-08)
- [X] T004 [P] Write `__tests__/platform-switch.test.ts`: the mark is written with `from` and `at`, read once and cleared on every read, ignored after 10 minutes (data-model.md Switch mark.from, Switch mark.at); the landing table (data-model.md "Landing rule"), including a resolved page on `data.tenant`'s platform (saved `redirect-to` or `?redirect-path=`) winning over a valid mark, and every branch staying same-origin; the follower rule (data-model.md "Follow signal": token event with another platform → follow, same platform → nothing, `tenant`-only event → nothing, no route platform → nothing)
- [X] T005 Implement `lib/iblai/platform-switch.ts` (`writeSwitchMark`, `takeSwitchMark`, `switchLanding`, `followTarget`) until T004 passes; `switchLanding` falls back to `safeRedirectPath` from `lib/iblai/auth-utils.ts`
- [X] T006 [P] Write `__tests__/credits.test.ts`: `reportCreditsExhausted` dispatches one cancelable `creditsexhausted` whose detail is `{ type: "credits.exhausted", ...data }`, logs "[ibl.ai] Out of credits, but no CreditExhaustionHandler is mounted." when no listener calls `preventDefault` and nothing when one does; `isItemPaywall` is true for a body with `has_access`, `item_type` or `pricing` and false for a credits body, `null` and a string (contracts/credits-exhaustion.md "Helpers")
- [X] T007 Implement `lib/iblai/credits.ts` (`CREDIT_EXHAUSTION_EVENT`, `reportCreditsExhausted` as iblai/base#323's handler defines them, `isItemPaywall`) until T006 passes

**Checkpoint**: `pnpm test` passes, every journey passed on 3.6.0, and both modules are at ≥ 95 % lines.

---

## Phase 3: User Story 1 — Choosing another platform lands on that platform (P1) 🎯 MVP

**Goal**: a finished switch lands on the chosen platform's Home in the tab that started it.

**Independent Test**: from any page, open Organizations and finish a switch; the tab shows the chosen platform's Home.

- [X] T008 [P] [US1] Write `e2e/journeys/switch.journey.spec.ts` (failing first): SWITCH-01 (popup URL is `<auth>/me?action=switch-tenant…popup=1`, page URL unchanged), SWITCH-02 and SWITCH-03 (mark set by choosing Organizations, then `/sso-login-complete?data=` built from the signed-in session → `/platform/<data.tenant>`, platform name in the top bar; from Home and from a project page), SWITCH-04 (member account → PROJ-06's message), SWITCH-05 (`data.tenant` = `main` → "Base doesn’t build on this platform"), SWITCH-06 (popup closed → same URL, still signed in), SWITCH-07 (no mark → `/start` as today), SWITCH-08 (412 px: Organizations reachable by touch, landing as SWITCH-02); research.md R8
- [X] T009 [US1] Add `openOrganizationChooser(tenantKey)` to `lib/iblai/platform-switch.ts` (not `auth-utils.ts`, which the landing rule imports): `writeSwitchMark` (data-model.md Switch mark.from) then `openTenantSwitcher({ authUrl: config.authUrl(), tenant: tenantKey, popup: true })` (contracts/switch-landing.md), unit-tested in T004
- [X] T010 [US1] In `components/navbar/user-profile-button.tsx` pass `onOrganizationsClick={() => openOrganizationChooser(tenantKey)}` and `showTenantSwitcher={liveAdmin}`; pass `liveAdmin` (`isAdmin && adminMode`) from `components/navbar/nav-bar.tsx` (FR-007)
- [X] T011 [US1] In `app/sso-login-complete/page.tsx` set `resolveRedirectPath={(path, data) => switchLanding(path, data, takeSwitchMark())}` (SsoLogin's `path` is already saved `redirect-to` || `?redirect-path` || default); keep `onLoginSuccess` writing `app_tenant`
- [X] T012 [US1] In `providers/iblai-providers.tsx`, on mount, `deleteCookieOnAllDomains("ibl_tenant_switching", location.hostname)` and `refreshTenantSwitchLock()`, and call `useTenantSwitchSync()`, as the CRM's providers do (FR-006, research.md R4)

**Checkpoint**: SWITCH-01–SWITCH-08 pass; START-* journeys still pass.

---

## Phase 4: User Story 2 — An admin who runs out of credits can pay on the spot (P1)

**Goal**: the admin's refusal opens the change-mode picker on the page.

**Independent Test**: as the admin, dispatch `creditsexhausted`; "Change Your Plan" opens with the current plan marked; Add One-Time Credits opens Billing.

- [X] T013 [P] [US2] Write `e2e/journeys/credits.journey.spec.ts` (failing first), answering `GET …/billing/account/` with `page.route` so the test platform's missing credit account doesn't decide the outcome: CRED-01 (admin, Admin mode: dialog "Change Your Plan", "Current Plan" on the routed `plan_key`), CRED-02 (Add One-Time Credits → `/admin/billing`), CRED-03 (routed plan change → billing refetched: a second billing request is seen and the balance text updates), CRED-04 (close → same URL; a second event reopens), CRED-06 (billing routed to 400 "No credit account supported for this platform." → `/admin/billing`), CRED-07 (User mode → dialog; Add One-Time Credits → Admin mode on and `/admin/billing`), CRED-08 (two events 200 ms apart → one dialog, one toast), CRED-09 (412 px: plans, Add One-Time Credits and Close in view by touch, no sideways scroll), CRED-05 (billing off through the runtime `window.__ENV__`, which `config.stripeEnabled()` reads first: → `/admin/billing`, from User mode too, never a picker)
- [X] T014 [US2] Make `components/credit-exhaustion-handler.tsx` iblai/base#323's handler (`onAddCredits` and `planPicker` props; an admin's 402 opens the picker through `use402ErrorCheck({ navigateToAdminBilling })` with billing on; the picker waits for `useGetAccountBillingInfoQuery({ platform_key: resolveAppTenant() })`, skipped until it opens, and goes to Billing when it fails; `currentPlanKey` (data-model.md "Platform billing"); `onPlanChanged` → refetch; handled events `preventDefault`ed), its event helpers imported from `lib/iblai/credits.ts` and re-exported; add `useOpenPlanPicker()` (the picker with billing on, else `openBillingTab`); in `app/platform/[tenantKey]/layout.tsx` pass `onAddCredits` → `setAdminMode(true)`, push `/platform/<key>/admin/billing`
- [X] T015 [US2] In `providers/iblai-providers.tsx` hand the data layer's credits 402 to `reportCreditsExhausted`, skipping `isItemPaywall` bodies; `openBillingTab` stays the Billing page (billing off), its comment one line
- [X] T016 [P] [US2] Replace `config.mainTenantKey()` with `useSubscriptionConfig().mainTenantKey` in `components/platform/base-sidebar.tsx` (`PlatformAccountSheet mainPlatformKey`) and `components/project/chat-pane.tsx` (`chatConfig.mainTenantKey`) (FR-016)

**Checkpoint**: CRED-01–CRED-09 pass; K10's old assertion is superseded (T030).

---

## Phase 5: User Story 3 — Refusals in the builder, publishing and previews take the same path (P2)

**Goal**: Base's own refusals reach the one handler and keep their project lines.

**Independent Test**: answer a request, a publish and a preview deploy with 402; each line shows and the admin's picker opens.

- [X] T017 [P] [US3] Extend `__tests__/dm.test.ts`: a 402 credits body dispatches one `creditsexhausted` with the body and still throws `PlatformError(402, "credits")`; an item-paywall body (`has_access`, `item_type`, `pricing`) dispatches nothing
- [X] T018 [P] [US3] Add CRED-10 (the request's socket answers 402 → status line "The platform refused the request: it’s out of credits.", ready versions stay, picker opens), CRED-11 (hosting deployment POST routed to 402 → publish dialog says the platform is out of credits, picker opens), CRED-12 (preview deploy routed to 402 → the version says so with Try again, picker opens) to `e2e/journeys/credits.journey.spec.ts`, reusing `e2e/journeys/build-helpers.ts` and the 402 answers in `e2e/journeys/build-failures.journey.spec.ts`
- [X] T019 [US3] In `lib/base/dm.ts#dmFetch`, call `reportCreditsExhausted(body)` before throwing on a 402, unless `isItemPaywall(body)` (data-model.md "Credits refusal")
- [X] T020 [US3] In `components/project/status-bar.tsx`, make Add credits a button calling `useOpenPlanPicker()` instead of a link to `/admin/billing`
- [X] T021 [US3] Keep `<Chat>`'s `navigateToAdminBilling` in `components/project/chat-pane.tsx` on the Billing page: web-containers 2.1.0 and 2.6.0 call it only from the spend-cap toast's Open Billing, and a spend limit is no plan (research.md R6); the starter keeps it on Billing too
- [X] T022 [US3] In `components/project/chat-pane.tsx`'s `on402Error`, call `reportCreditsExhausted(data)` after `on402()`, so the picker opens with the status line (FR-009)

**Checkpoint**: CRED-10–CRED-12 and BUILD-07 pass.

---

## Phase 6: User Story 4 — Other open Base tabs follow the switch (P2)

**Goal**: an idle tab follows another tab's finished switch; nothing switches back.

**Independent Test**: two pages in one context; a new token and another platform in one → the other reaches that platform's Home within 5 s.

- [X] T023 [P] [US4] The follower's rule is unit-tested in T004 (`followTarget`); Base's vitest runs `.test.ts` files without a DOM, so the hook's hold and its navigation are SWITCH-09–SWITCH-13's (FR-014)
- [X] T024 [P] [US4] Add SWITCH-09 (second page reaches `/platform/<tenant>` within 5 s, signed in), SWITCH-10 (after 10 s both pages still on it, no sign-in page), SWITCH-11 (a project page with an unsent message stays and shows "You switched to … in another tab." with Go; Go → the new Home; clearing the composer → follows by itself), SWITCH-12 (same-platform token write → no navigation), SWITCH-13 (in the held page, a project write routed to 403 → its error line shows, nothing marked saved, the switch line stays) to `e2e/journeys/switch.journey.spec.ts`
- [X] T025 [US4] Make `lib/iblai/use-follow-platform-switch.ts` iblai/base#323's hook (`useFollowPlatformSwitch(routeOrg, busy, home)`, returning the platform it holds for), its rule `followTarget` from `lib/iblai/platform-switch.ts`, reading `localStorage.tenant` (not `resolveAppTenant()`, research.md R4) and navigating with `window.location.assign(home(org))`
- [X] T026 [US4] In `app/platform/[tenantKey]/layout.tsx` call `useFollowPlatformSwitch(tenantKey, busy, home)` with `home` = `/platform/<key>`, and hand `busy`'s setter and the held platform to the pages through `lib/iblai/platform-switch-hold.tsx`
- [X] T027 [US4] Let `components/project/workspace.tsx` hand the hold its busy flag (owner, and a request running or the composer not empty, the same test as `Project.leave`); while held, `components/project/status-bar.tsx` shows `Project.switchedElsewhere` with a `Project.goThere` button, in the bar's existing quiet style, beside whatever the bar says, so the workspace's existing error line keeps showing any refused write (FR-014: fail loudly, never retried on the new platform)

**Checkpoint**: SWITCH-09–SWITCH-13 pass.

---

## Phase 7: User Story 5 — Members and free-trial users keep the SDK's own next step (P3)

**Goal**: nothing changes for non-admins.

**Independent Test**: as the member, dispatch `creditsexhausted`: contact-admin; with a pricing table: the picker.

- [X] T028 [P] [US5] Move M6 and M7 from `e2e/journeys/member.journey.spec.ts` into `e2e/journeys/credits.journey.spec.ts` as CRED-13 and CRED-14 (CRED-13 also asserts no "Change Your Plan" and no Billing link; CRED-14 asserts the SDK's four plan cards and that no checkout page opens), and add CRED-15 (member whose current platform entry — the one the SDK's `useCurrentTenant()` reads — is marked `is_advertising`, billing on → "Choose Your Plan") and CRED-16 (a session whose only platform is `main` → `/start` offers to create a platform; no credits dialog)
- [X] T029 [US5] Keep #323's doc comment of `CreditExhaustionHandler` (who sees what) and point its mount at `app/platform/[tenantKey]/layout.tsx`

**Checkpoint**: CRED-13–CRED-16 pass for the member account.

---

## Phase 8: Polish & Cross-Cutting

- [X] T030 Remove K10 from `e2e/journeys/pages.journey.spec.ts` (superseded by CRED-01) and its ledger rows
- [X] T031 Run prettier on the files this feature changed, and only those — no formatter ran: Base has no prettier (or other formatter) config or dependency, and its files aren't prettier-clean, so each changed file keeps its own conventions by hand (`smooth show 243b104c`)
- [X] T032 `pnpm typecheck`, `rtk proxy ./node_modules/.bin/oxlint --max-warnings 0`, `pnpm test` — clean: oxlint 0 warnings on 207 files, vitest 222/222
- [X] T033 `pnpm test:e2e` (all journeys), then `pnpm e2e:coverage` ≥ 95 % — every SWITCH and CRED journey passed (29 of 29, at desktop width), and build-roles after T038; `pnpm e2e:coverage` 100.0 %. Failed outside this feature: on 2026-12-10 hosting refused every deploy (`No file was submitted`), so TPL-04, SEED-11 and the preview and publish journeys couldn't pass; BUILD-02's CRM build outran its 15 minutes twice and its serial chain didn't run, so LOOK-16, PROJ-02 and PROJ-08 found no ready project. Not run: START-02 (a password sign-in meets the bot check in headless Chrome) and BUILD-17, PREV-05 and PUB-04 (they sign in after a deploy)
- [X] T034 Touch test per `specs/008-platform-switch-and-credits/quickstart.md`, headless Chrome through `npx @playwright/cli@latest`, including the real chooser round trip with a two-platform admin — steps 1 and 2 up to the pick (the real chooser opens from Home and from a project page, and Stay where I am leaves Base as it was), and steps 4 to 7 as the admin in Admin and User mode and the member, at 1440 and 412 px; the console held only the known 400. The pick and the other-tab follower (steps 1 to 3 after the pick) were not run: the two-platform account's sign-in needs an emailed code, and the maintainer chose to skip the real pick. Findings in Q1 (T035)
- [X] T035 `/speckit-qa` over this feature into `specs/008-platform-switch-and-credits/qa/`, answer every finding in the spec, `pnpm qa:check` — `qa/Q1-2026-12-11.md`: CRED-1 (Billing shows the platform's Organization settings when its billing is off) → CRED-17 and CRED-2 (Contact Now's mail is addressed to no one) → CRED-18, both tests failing before their fix; SHARED-1 and SHARED-2 repeat spec 001's findings → Follow-up; seven checks fine; `pnpm qa:check` passes

### Found while implementing (research.md R9)

- [X] T036 Store `current_tenant` as the SDK reads it: `currentTenantRecord()` in `lib/iblai/tenant.ts` (unit-tested in `__tests__/tenant.test.ts`), written by `saveCurrentTenant` in `providers/iblai-providers.tsx` with `syncAuthToCookies` in the same step, so `useIsAdmin()` is true for admins (CRED-01 to CRED-12 need it) and the cookie mirror matches
- [X] T037 With billing off, an admin's refusal and the status bar's Add credits turn Admin mode on before Billing (`onAddCredits` in `components/credit-exhaustion-handler.tsx`, `setAdminMode` in `useOpenPlanPicker()`), so User mode isn't bounced home; CRED-05 covers User mode
- [X] T038 End each journey test with `page.unrouteAll({ behavior: 'ignoreErrors' })` in the `unrouted` fixture of `e2e/journeys/helpers.ts`, so a route still reading when its test ends can't fail the next test (T033's first run lost build-roles to it; research.md R9)

---

## Dependencies & Execution Order

- Phase 1 → Phase 2 → stories. T003, with its journey run, before Phase 3.
- US1 (Phase 3) needs T005. US4 (Phase 6) needs T005 and US1's T012.
- US2 (Phase 4) needs T007. US3 (Phase 5) needs US2's T014 (the handler opens the picker) and T007.
- US5 (Phase 7) needs US2 (to prove the admin change left members alone).
- Polish after every story.

## Parallel Opportunities

- T001, T002; T004 with T006 (then T005, T007).
- US1 and US2 in parallel after Phase 2 (different files, except `providers/iblai-providers.tsx`: T012 and T015 in sequence; `app/platform/[tenantKey]/layout.tsx`: T014 and T026 in sequence).
- Within a story, the test tasks marked [P] with the first implementation task.

### Example: User Story 2

```text
T013 credits.journey.spec.ts (CRED-01–CRED-09)   ‖   T016 mainPlatformKey in base-sidebar.tsx + chat-pane.tsx
then T014 handler and layout, then T015 providers
```

## Implementation Strategy

1. **MVP**: Phases 1–3 (the switch lands on the chosen Home) — shippable alone.
2. Phase 4 (the admin's picker) — the credit exhaustion popup.
3. Phases 5–6 (Base's own refusals, other tabs).
4. Phase 7 regression, Phase 8 polish, QA.

## Phase 9: Convergence

- [X] T039 Make Base's Billing page say when the platform's billing is off: in `app/platform/[tenantKey]/admin/billing/page.tsx`, when the current platform's `show_paywall` (from the SDK's `useCurrentTenant()`) is false, render the house `EmptyState` with "Billing is off on this platform" and one plain line, both keys in `messages/en.json`, instead of `<AccountPanel tab="billing" />`, until `CRED-17 ·` passes per US2/AC10 (CRED-17, Q1/CRED-1) (missing)
- [X] T040 Give Contact Now's mail a recipient: `supportEmail()` in `lib/iblai/config.ts` treats an empty `NEXT_PUBLIC_SUPPORT_EMAIL` (as `.env.example` ships it) as unset, `getEnv` unchanged for other keys, with the case in `__tests__/config.test.ts`, until `CRED-18 ·` passes per US5/AC5 (CRED-18, Q1/CRED-2) (missing)
- [X] T041 After T039, make CRED-05 and CRED-06 in `e2e/journeys/credits.journey.spec.ts` assert Base's Billing page (its "Billing" heading, and T039's line where billing is off) instead of the SDK panel's `nav[aria-label="Organization settings"]`, and rewrite the "Not covered yet" note in `e2e/COVERAGE.md` that says `admin/billing` opens on Organization per US2/AC6 (CRED-06) (contradicts)
- [X] T042 Run `e2e/journeys/switch.journey.spec.ts` and `e2e/journeys/credits.journey.spec.ts` at 412 px as well as at desktop width (the `mobile` project in `e2e/playwright.config.ts`, or a phone describe in each), fixing what fails there per SC-006 (partial) — the `mobile` project runs both: 23 of 31 passed first, the 8 failures were the tests' and pass now at 412 px and on desktop. Below 768 px a project shows Chat or Preview (`projectView` in `e2e/journeys/build-helpers.ts`, which `showsVersion` calls); below 640 px SWITCH-02 reads the platform's name in the profile menu, as the trail drops it; SWITCH-11 passed on a rerun. The top bar hides the Admin mode switch below 768 px (`hidden md:flex`), so CRED-05 and CRED-07 widen to reach it: an admin on a phone has no User mode, raised with the maintainer, not changed here

## Phase 10: Convergence

- [X] T043 Send the plan pickers Base mounts itself back through the sign-in page: in `components/navbar/nav-bar.tsx` default the top bar `CreditBalance`'s `redirectUrl` to `loginReturnUrl()` instead of `window.location.origin`, and in `components/settings/settings-page.tsx` pass `redirectUrl={loginReturnUrl()}` to Settings' credit-limits `BillingTab` instead of `window.location.href` (the pricing session refuses a return on Base's own domain, `smooth show 1b0072c0`); add CRED-19 to US2 in `spec.md` (the plan picker opened from the top bar's balance, the Billing page or Settings' credit limits asks for its plans with a return through the sign-in page) and its journey in `e2e/journeys/credits.journey.spec.ts`, failing first on the `redirect_url` the pricing-page session is asked with, with its ledger rows in `e2e/coverage.json` and `e2e/COVERAGE.md`, per FR-016 (partial) — CRED-19 failed first: the top bar’s picker asked with `redirect_url=http://localhost:3000`. It passes at desktop width and at 412 px
- [X] T044 Make Base's Billing page mount the SDK's `BillingTab` (`tenant`, `username`, `currentUserEmail`, `mainPlatformKey` from `useSubscriptionConfig()`, `redirectUrl={loginReturnUrl()}`) in `app/platform/[tenantKey]/admin/billing/page.tsx` instead of `<AccountPanel tab="billing" />`, whose `Account` gives its Billing tab no `redirectUrl` (web-containers 2.6.0 `profile/account.js`); keep T039's billing-off state; CRED-19 covers the Billing page (maintainer, 2026-12-11), per FR-016 (partial) — K8 failed first on the account panel’s `nav[aria-label="Organization settings"]`. K8 now routes billing on and asserts the Billing tab alone, and passes, as CRED-19’s Billing step does. COVERAGE.md’s “Not covered yet” names what of the Billing tab is left
- [X] T045 Record in `spec.md` the maintainer's two answers of 2026-12-11 under Clarifications (Billing mounts `BillingTab` with the sign-in return; the phone sidebar sheet gets the Admin mode switch), and under Waiting on the Platform that the SDK's `Account` gives its Billing tab no `redirectUrl`, so the account panel's Billing tab on the other admin pages and in the sidebar's account sheet still asks for a return on Base's own address, while Billing and Settings mount `BillingTab` with the sign-in return, per FR-016, Constitution IX (partial) — both answers are under Session 2026-12-11. Waiting on the Platform: “A checkout return for the account panel’s Billing tab” (the sidebar’s account sheet mounts the same `Account`, `account-sheet.js`)
- [X] T046 Record under Waiting on the Platform in `spec.md` that data-layer 2.4.0 retries a 402 on its service queries for about 31 s before calling the 402 handler (research.md R9), so an SDK query's refusal reaches the picker that late while Base's own calls, the builder chat and an embedded agent reach it at once; Base needs the data layer to hand a 402 over without retrying, as its base-query path does (`NON_RETRYABLE_STATUS_CODES`), per SC-003, Constitution IX (partial) — Waiting on the Platform: “A 402 handed over without retries” (data-layer 2.4.0 `NON_RETRYABLE_STATUS_CODES = [...NEVER_RETRY_STATUSES, 402]`)
- [X] T047 Give admins on a phone the Admin mode switch in the sidebar sheet (`components/platform/base-sidebar.tsx`, below 768 px only, the same `AdminModeSwitch` in the sheet's quiet style; the top bar keeps it from 768 px), and make `userMode()` in `e2e/journeys/credits.journey.spec.ts` use it at 412 px instead of widening the page, so CRED-05 and CRED-07 run on a phone as an admin would (maintainer, 2026-12-11), per SC-006, US2/AC7 (CRED-07), Constitution VII (partial) — a custom section at the end of `BaseSidebar`’s sections, only when `isMobile && isAdmin`. Without it CRED-07 on the `mobile` project failed waiting for `switch "Admin mode"`; with it, CRED-05 and CRED-07 pass at 412 px and at desktop width
- [X] T048 After T044, make CRED-06's billing-on case run: route the platform's billing on (`platformRowIs` with `show_paywall: true`, as CRED-03 does) and assert the Billing tab's own content instead of the SDK panel's `nav[aria-label="Organization settings"]` (`smooth show d44511d3`), per T041, US2/AC6 (CRED-06) (partial) — CRED-06 routes billing on and asserts the `Billing sections` tab list and no Change Plan; it passes at desktop width and at 412 px

## Phase 11: User Story 6 — A session that ended signs in again (P2, maintainer 2026-12-11)

**Goal**: a dead session, answered 403 "Invalid token.", signs in again; a live session's refusal stands.

**Independent Test**: the platform list answered 403 "Invalid token." and the check 401 → the tab reaches the sign-in service with the page as its return.

- [X] T049 [P] [US6] Add SESSION-01–SESSION-03 to `e2e/coverage.json` and `e2e/COVERAGE.md` as a `session` journey, and `journeys/session.journey.spec.ts` to the `mobile` project in `e2e/playwright.config.ts` (SC-006) — 27 journeys, 223 checkpoints after it (224 with CRED-19)
- [X] T050 [P] [US6] Copy iblai/base#323's `__tests__/session-check.test.ts` (base `8e1af056`, the vibe-starter's), failing first — 7 of 7 failed with no module, pass after T051
- [X] T051 [US6] Copy #323's `lib/iblai/session-check.ts` byte-identical until T050 passes (`cmp` against base `8e1af056`) — `cmp` against base `8e1af056`: identical
- [X] T052 [P] [US6] Extend `__tests__/dm.test.ts`, failing first: a 401 or 403 asks the session check once, with the session's token; its 401 sends the tab to `tokenRefreshUrl()` and throws `PlatformError(401, "signedOut")`; any other answer, or none, throws the refusal as it came; other statuses ask nothing — the 5 new cases failed before T053; `__tests__/dm.test.ts` 34 of 34 after it
- [X] T053 [US6] In `lib/base/dm.ts#dmFetch`, ask `signInIfSessionEnded(config.dmUrl(), …)` on a 401 or 403 before throwing, until T052 passes (FR-020, research.md R10)
- [X] T054 [US6] In `providers/iblai-providers.tsx`, register the data layer's `403` as #323's starter does: `signInIfSessionEnded(config.dmUrl(), () => { window.location.href = tokenRefreshUrl(); })`
- [X] T055 [US6] Write `e2e/journeys/session.journey.spec.ts`, failing first: SESSION-01 (the platform list answered 403 "Invalid token." and the check 401 until the page leaves, the sign-in service routed to a stub → `/login/complete` with the page as `redirect-path`, no permission text on the way), SESSION-02 (Projects' list refused 403 "Invalid token." mid-use → the same, back to Projects), SESSION-03 (a live session's 403 → the refusal named, the check answered by the platform itself, no trip within 4 s) — all three failed with T053 and T054 turned off (no trip; no check asked), pass with them: 12 of 12 over two runs at desktop width and 412 px. On a phone, Home’s own read of the list could land after the session was marked dead and sign in from Home, so SESSION-02 and SESSION-03 wait for it first (`openHome`)
- [X] T056 [US6] Gates: `pnpm typecheck`, oxlint (`rtk proxy`), `pnpm test` with the changed files ≥ 95 % lines, `pnpm build`, `pnpm e2e:coverage`, `pnpm qa:check`, the session journey at desktop width and 412 px — typecheck and oxlint clean; `pnpm test` 35 files, 241 tests. Line coverage is not measured: Base has no unit coverage provider (`@vitest/coverage-v8` is not installed). `lib/iblai/session-check.ts` is #323’s module with #323’s test, and every new branch in `dmFetch` has its own case. `pnpm build` passes; `pnpm e2e:coverage` 224 checkpoints, 100.0 %; `pnpm qa:check` passes. The session, credits, switch, pages and settings journeys at desktop width, and the session, credits, switch and mobile journeys at 412 px: 85 of 87 passed. CRED-16 and SWITCH-11 failed at desktop width in that run, and both passed twice each alone with nothing changed. CRED-16 had left Base through the SDK’s own switch to `main` (`…/login/complete?tenant=main&redirect-to=…`, no `redirect-path`), not the session check. Refusal journeys rerun with the check in place: SWITCH-13, PROJ-06, BUILD-14, CONN-09, SET-08, AUTO-06, ONB-06 and FIND-04 pass. PUB-09’s setup builds a real project and was stopped before it finished; it asks its refusals directly, not through `dmFetch`

**Checkpoint**: SESSION-01–SESSION-03 pass.

## Phase 12: Convergence

- [X] T057 Record in `plan.md`’s decisions the `max-w-7xl` wrapper around the SDK’s `BillingTab` on the Billing page and Members’ credit limits (`app/platform/[tenantKey]/admin/billing/page.tsx`, `components/settings/settings-page.tsx`). It keeps the tab’s own `container mx-auto max-w-7xl` from centring past a 1,600 px window, so the tab starts on the house header’s edge: at 1920 px the header is at 288 px, the tab at 448 px without the wrapper and 288 px with it. Or remove it, per Constitution IV (unrequested) — kept and recorded as the plan’s “The Billing tab’s width” decision

## Phase 13: Convergence

- [X] T058 [US6] Write the membership rule's tests first in `__tests__/tenant.test.ts`, failing on the missing export: a pure rule in `lib/iblai/tenant.ts` from the read's state (loading, failed, refused 403 with the session check pending or holding, answered) and the route's platform to what Base shows: the loading screen, the named failure with Try again, `PlatformRefused` (`main`, or a platform the fresh list doesn't hold), or the platform; no route platform opens as today. Per FR-021, US6/AC4, Edge Cases (missing) Failed first on the missing exports (ten tests, `platformsRead is not a function`), then pass: `tenant.test.ts` 21 of 21.
- [ ] T059 [US6] Build the membership gate until T058 and SESSION-04 pass, per FR-021, US6/AC1, US6/AC4, Edge Cases (missing). In `providers/iblai-providers.tsx`, on a platform route and before `TenantProvider` renders, read the builder's platforms with the data layer's `useUserPlatformsQuery({ username })`:
  - show the loading screen meanwhile;
  - name a 403 only once `signInIfSessionEnded` (FR-020) says the session holds, so SESSION-01 still shows no permission error;
  - name a failure on Base's own page in the house look of `PlatformRefused` (LOOK-17): titled, "Your platforms didn’t load." with `useErrorText`'s sentence for its kind, and Try again, which reads the list again;
  - write the fresh list to `tenants`, as the SDK's `saveUserTenants` does, so the providers and the layout refuse from it (PROJ-10, PROJ-11);
  - hand `TenantProvider` a `redirectToAuthSpa` whose `logout` shows the same failure instead of signing out;
  - put the new text in `messages/en.json`.
  - Built: `components/platform/platform-gate.tsx` around `TenantProvider`, the rule in `lib/iblai/tenant.ts`, `PlatformGate.*` in `messages/en.json`. The gate doesn’t write `tenants`: the SDK’s provider saves its own fresh list before its children render (research.md R11). SESSION-04 passes up to Try again at desktop and 412 px; its last step waits on a live test session (the saved sessions answer 401, and the sign-in service’s reCAPTCHA refuses the headless setup).
  - Live on 2026-12-16, by hand in Chrome as the signed-in admin of a fresh platform, the journey’s stubs made inside the page (`fetch` patched, the list’s cache entry dropped): at desktop width and 412 px the six reads fail over 31 s, the failure is named, no join is asked, nobody is sent away, and Try again opens the page once the platform answers. The tab kept the failure’s title after Try again; `useDocumentTitle` now gives the title back (`titleHold` in `lib/use-document-title.ts`, `__tests__/document-title.test.ts`, failing first), and SESSION-04 asserts the page’s own title. The journey itself still waits on a live Playwright session.
  - 2026-12-17: nothing runs the journey since constitution 2.0.0; SESSION-04’s last step waits on a Chrome pass that drives it in the admin’s profile, not on a Playwright session.
- [X] T060 Record the gate per plan: Decisions (missing): a row in `plan.md`'s Decisions (FR-021, maintainer 2026-12-15, the SIS's guard as the model) and the gate in its source map; research.md R11, the SDK provider's sign-out on a failed list in web-utils 3.2.0 (six reads over about 31 s, four joins, then `redirectToAuthSpa(…, true)`). Recorded: `plan.md`’s FR-021 row and source map, research.md R11.
- [ ] T061 Gates per SC-006, SC-007, Constitution V (missing): `pnpm typecheck`, oxlint (`rtk proxy`), `pnpm test` with the changed files ≥ 95 % lines, `pnpm build`, `pnpm e2e:coverage`, `pnpm qa:check`. Then, on the new build, SESSION-01 to SESSION-04 at desktop width and 412 px, and the journeys that pass through the providers' platform paths: PROJ-06, PROJ-10, PROJ-11, the switch journey and the navigate journey. So far: typecheck, oxlint (0 on 213 files), `pnpm test` (256), `pnpm build`, `pnpm e2e:coverage` (100 %, 239 checkpoints) and `pnpm qa:check` pass; no coverage provider is installed for the line count, and each branch of the new rule has its own test. SESSION-01 passes at both widths; SESSION-02 to SESSION-04 and the other journeys wait on a live test session. On 2026-12-16, with the title fix: typecheck, oxlint, `pnpm test` (260), `pnpm build`, `pnpm e2e:coverage` (100 %, 239 checkpoints) and `pnpm qa:check` pass. The same day by hand in Chrome, as the admin of a fresh platform who is also a member of the shared one, at desktop width and 412 px: SESSION-02 with the real sign-in service’s trip (4 ms and 10 ms after the refusal, back on Projects), SESSION-03, SESSION-04, PROJ-10, PROJ-11 (one read of the list each, no join), NAV-05 and the Organizations menu at 412 px; at desktop width: NAV-01, NAV-02, NAV-04, FIND-01’s search, SWITCH-01, SWITCH-06, a real pick of the shared platform (SWITCH-05) with its way back, and SWITCH-09 with a second tab (it followed 9 ms and 11 ms after the new token in two runs). Found, against FR-005 and FR-006, and fixed the same day (T062 to T064): a second tab still behind the gate’s loading screen when the switch finishes didn’t follow, since the follower is mounted with the platform’s layout; it then opened on the old platform and the SDK put the session’s platform back in place, with no new token for the other tabs to hear (seen once by chance, then made on purpose by holding the tab’s read of the list). Not run: PROJ-06 and NAV-06 (no member session), a switch between two platforms Base builds on, and the Playwright journeys themselves, which still wait on a saved session.
  - 2026-12-17: nothing runs the journeys since constitution 2.0.0; what waited on a saved session waits on a Chrome pass in the e2e accounts’ profiles: PROJ-06 and NAV-06 as the member, and the switch, session and navigate checkpoints at desktop width and 412 px.

## Phase 14: Convergence

- [X] T062 [US4] Write the rule’s tests in `__tests__/platform-switch.test.ts` before the rule, per FR-005, SWITCH-14 (QA Q3/SWITCH-1): before a page is up the tab follows at once; once one is up the follow is the page’s, which may hold work (FR-014); a refresh on the same platform, a switch that only started and a path off a platform still move nobody. Written first, three cases on the missing export `followBeforePage`; run only at the end with everything else, at the maintainer’s word on 2026-12-16 (“run the tests last”): `platform-switch.test.ts` passes, `pnpm test` 264.
- [X] T063 [US4] Build the follower before a page is up until T062 passes, per FR-005, SWITCH-14: `followBeforePage` in `lib/iblai/platform-switch.ts`; `useFollowPlatformSwitchBeforePage` in `lib/iblai/use-follow-platform-switch.ts`, which stands down while a platform page’s own follower is mounted (a count the page’s hook keeps); mounted in `providers/iblai-providers.tsx` with the route’s platform, before any loading screen. No new text.
- [ ] T064 [US4] Journey SWITCH-14 in `e2e/journeys/switch.journey.spec.ts`, with its checkpoint in `e2e/coverage.json` and `e2e/COVERAGE.md`, per SWITCH-14: a second tab reloads and waits on the list of its platforms (held by `page.route`), a switch finishes in the first, the second goes to the chosen platform, and the session is still the chosen platform’s once the held read is let go. Written and in the ledger (241 checkpoints); it has not run, since no saved session signs in (T061). By hand in Chrome on 2026-12-16 with the sign-in service’s real chooser, the second tab’s read held by a patched `fetch`: before the fix the tab stayed, then opened its old platform and put the session back; after it, the tab went to the chosen platform as the new token arrived, with no page up, and the session stayed. A tab holding an unsent message still stayed, with “You switched to … in another tab.” and Go (SWITCH-11), and a tab on a platform Base refuses now follows too.
  - 2026-12-17: nothing runs the journey since constitution 2.0.0; SWITCH-14 closes when a Chrome pass drives it in the admin’s profile, the held read a patched `fetch` as on 2026-12-16.
- [X] T065 Record the decision, per plan: Decisions (missing): `plan.md`’s FR-005 row and source map, research.md R12 (what the SDK’s provider is handed, why the old platform came back, what is left as it is), the spec’s Session 2026-12-16, FR-005 and two edge cases, and QA pass Q3 with its two SDK entries under Waiting on the Platform.
- [ ] T066 Gates per SC-006, Constitution V: on 2026-12-16 `pnpm typecheck`, oxlint (`rtk proxy`), `pnpm test` (264), `pnpm build`, `pnpm e2e:coverage` (100 %, 241 checkpoints) and `pnpm qa:check` (12 passes, every finding answered) pass. The switch and session journeys at desktop width and 412 px wait on a saved session, as in T061.
  - 2026-12-17: nothing runs the journeys since constitution 2.0.0; the switch and session checkpoints at desktop width and 412 px wait on a Chrome pass, as in T061.

## Phase 15: Constitution 2.0.0

- [ ] T067 Carry constitution 2.0.0’s Principle V: e2e is a Claude-driven Chrome pass through `claude --chrome` (every touched checkpoint in full, every sidebar page as an admin and as a member with the console and network read), the journey files are its written steps and nothing runs them, and each test account has its own Chrome profile signed in by the maintainer (`package.json` without the scripts that run Playwright or `e2e:sweep`; `e2e/sweep.mjs` run in an E2E account’s tab; `AGENTS.md`, `README.md`, `e2e/COVERAGE.md`, the header of `e2e/playwright.config.ts` and `.specify/templates/overrides/qa-template.md`; the quickstarts of 001, 002, 005, 006, 007 and 008, plans 001 and 008, and notes under T059, T061, T064, T066, 003’s T024, 005’s T022 and 006’s T020)
  - 2026-12-17: written. `pnpm typecheck`, oxlint (`rtk proxy`), `pnpm test` (264), `pnpm build`, `pnpm e2e:coverage` (100 %, 241 checkpoints) and `pnpm qa:check` (12 passes) pass; `node e2e/sweep.mjs` refuses outside a tab. The sweep’s dry run in the E2E admin’s profile has not run: no Chrome was connected to the session.
