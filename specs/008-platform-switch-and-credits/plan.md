# Implementation Plan: Switching Platforms and Running Out of Credits, the SDK's Latest Way

**Branch**: `008-platform-switch-and-credits` | **Date**: 2026-12-09 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/008-platform-switch-and-credits/spec.md`

## Summary

Base already opens the sign-in service's platform chooser and already has the vibe-starter's
credits handler. This feature closes the gap to the SDK's latest behaviour: a finished switch lands
on the chosen platform's Home (a one-shot switch mark read by sign-in completion), other open tabs
follow it (the vibe-starter's follower, iblai/base#323), an admin who runs out of credits gets the
SDK's plan picker on the page in change mode instead of being sent to Billing (#323's handler), and
Base's own refusals (builder chat, publish, preview deploys) reach that one handler. The SDK moves to
3.6.0, the vibe-starter's pin (FR-018), though nothing here needs it (research.md R2).

## Decisions

The maintainer answered the last forks on 2026-12-10 (research.md R7). FR-014 was answered on
2026-12-09 (stay, say so, follow once idle, refused writes fail loudly).

| Fork | Decision | Consequence for the tasks |
|---|---|---|
| FR-009 — builder chat refusal | The picker opens at once | T022 dispatches the refusal from `on402Error` |
| FR-018 — SDK version | `@iblai/iblai-js` 3.6.0 (web-utils 3.2.0, web-containers 2.6.0, data-layer 2.4.0), with the starter's `pnpm-workspace.yaml` floors | T003 runs before Phase 3, every journey with it |
| Handler and follower | Match iblai/base#323 (open) now | No `change-plan.ts` registry: the handler is #323's, its event helpers live in `lib/iblai/credits.ts` so `dmFetch` can use them, and the follower is #323's hook |
| FR-020 — dead session (2026-12-11) | iblai/base#323's session check, byte-identical; the data layer's `403` and `dmFetch`'s 401/403 ask it (research.md R10) | T049–T056 |
| FR-016 — Billing page (2026-12-11) | Base's Billing page mounts the SDK's `BillingTab` with the sign-in return, as Members' credit limits does; the account panel's own Billing tab can't take one (Waiting on the Platform) | T043, T044, T048 |
| SC-006 — Admin mode on a phone (2026-12-11) | The sidebar's drawer holds the Admin mode switch below 768 px, where the top bar hides it | T047 |
| The Billing tab’s width (2026-12-12) | Billing and Members’ credit limits hold `BillingTab` to its own 80rem (`max-w-7xl`), so the SDK’s `container mx-auto` no longer centres it past a 1,600 px window. It starts on the house header’s edge, per the workspace’s align-every-edge rule: 288 px at 1920 and 1280 px, 16 px at 412 px. No card or border, and the SDK’s own styles are untouched (Constitution IV) | T057 |
| FR-021 — the list of the builder’s platforms (2026-12-15) | Guard in Base, as the SIS does: `PlatformGate` reads the list (the data layer’s `useUserPlatformsQuery`) before the SDK’s provider mounts on a platform route, names a list that doesn’t load with Try again, holds a 403 for the session check, and turns the provider’s sign-out after a failed join, and its `onAuthFailure`, into the same failure (research.md R11) | T058–T061 |
| FR-005 — a tab with no page up (2026-12-16) | Fix in Base: the providers mount a second follower, `useFollowPlatformSwitchBeforePage`, from the tab’s first render; it stands down while a platform page’s own follower is up, which may hold work (FR-014), and follows at once otherwise (`followBeforePage`). A tab that starts to run after the switch still opens the platform in its address (research.md R12) | T062–T065 |

Found while implementing (research.md R9), and fixed in the same change: Base stored `current_tenant`
as a bare key, so the SDK took every admin for a member (T036); and with billing off, an admin in
User mode was bounced home instead of reaching Billing (T037). Both are gaps #323's starter shares.

## Technical Context

**Language/Version**: TypeScript 5, React 19.2, Next.js 16.4 (App Router, client components)

**Primary Dependencies**: `@iblai/iblai-js` 3.6.0 (web-utils 3.2.0, web-containers 2.6.0, data-layer 2.4.0), bumped from 3.1.0 by T003; Redux Toolkit, next-intl (English only), sonner

**Storage**: the platform (billing info through the SDK); the SDK's own session keys; one per-tab `sessionStorage` switch mark (research.md R3)

**Testing**: Vitest (`__tests__/`), Playwright journey files (`e2e/journeys/`, ledger `e2e/coverage.json`) as the written steps of a Claude-driven Chrome pass through `claude --chrome`, never run (constitution 2.0.0, V), `pnpm e2e:coverage` ≥ 95 %

**Target Platform**: web (base.iblai.me), Chrome for tests; the desktop shell's in-place chooser is the SDK's

**Project Type**: web application (single Next.js app)

**Performance Goals**: switch landing < 10 s, other tabs < 5 s, picker < 2 s after a refusal (spec SC-001 to SC-003)

**Constraints**: constitution I, II, IV, VIII, IX; no new endpoint; SDK components as shipped

**Scale/Scope**: ~14 files changed, 4 added, ~29 journeys added or renamed, and the SDK bump

## Constitution Check

*GATE: checked before Phase 0 and again after Phase 1.*

| Principle | Check | Result |
|---|---|---|
| I. The Platform First | Billing, plans, switching and sign-in are the platform's and the SDK's. The switch mark is a per-tab navigation flag in `sessionStorage`, cleared on landing, holding no user data; nothing goes to `localStorage` | Pass, with note (Complexity Tracking) |
| II. One Architecture | Multi-org unchanged: the URL names the platform, the switch lands on `/platform/<key>`, `main` stays refused | Pass |
| III. Secrets on the Server | No token involved; checkout returns through the sign-in page | Pass |
| IV. It Looks Like ibl.ai | SDK `UpgradePackageModal`, `ContactAdminModal`, `UserProfileDropdown` as shipped; the only new Base copy is one status line and its Go button (FR-014) in the status bar's existing quiet style | Pass |
| V. Done Means Tested | A journey per acceptance ID, the coverage gate, the touch test (quickstart.md) | Pass (tasks) |
| VI/VII. QA | `/speckit-qa` before release; categories this touches: functional (one picker per refusal), permissions (members never see admin paths), mobile (412 px journeys), errors (billing unreadable → Billing) | Pass (tasks) |
| VIII. English, "platform" | New strings in `messages/en.json` only; "platform", never "tenant" | Pass |
| IX. Existing Endpoints Only | Existing endpoints only (below) | Pass |
| X. Lovable reference only | Not involved | Pass |

Each requirement's skill: FR-001–FR-007 `/iblai-vibe-auth` ("Going multi-org") and
`/iblai-vibe-profile` (the dropdown); FR-008–FR-017 `/iblai-vibe-credit-exhaustion`, with
`/iblai-vibe-billing` for the Billing page; FR-018 `/iblai-vibe-ops-upgrade`'s SDK step, pinned to 3.6.0
rather than `@latest`;
FR-019 none (the copy rule).

Endpoints used (all existing): the sign-in service's chooser `/me?action=switch-tenant` (SDK),
Base's `/sso-login-complete`, `GET …/dm/api/billing/account/?platform_key=` (SDK
`useGetAccountBillingInfoQuery`), the plan-change call inside `UpgradePackageModal`, the Stripe
pricing session's return through the login page (`loginReturnUrl()`).

**Post-design re-check**: unchanged after Phase 1; "Add credits in place" is under Waiting on the
Platform in the spec, not in the design.

## Project Structure

### Documentation (this feature)

```text
specs/008-platform-switch-and-credits/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── switch-landing.md
│   └── credits-exhaustion.md
├── checklists/requirements.md
└── tasks.md
```

### Source Code (repository root)

```text
package.json, pnpm-lock.yaml, pnpm-workspace.yaml # @iblai/iblai-js 3.6.0 and the starter's floors (T003)
lib/iblai/
├── platform-switch.ts            # NEW: switch mark, landing rule, follower rule, openOrganizationChooser() (unit-tested)
├── credits.ts                    # NEW: the creditsexhausted event, reportCreditsExhausted, isItemPaywall (#323's helpers)
├── use-follow-platform-switch.ts # NEW: #323's follower hook, its rule from platform-switch.ts; the follower before a page is up (SWITCH-14)
├── platform-switch-hold.tsx      # NEW: the layout's busy flag and held platform, for the workspace
├── session-check.ts              # NEW: #323's session check, asked after a refusal (FR-020)
└── tenant.ts                     # currentTenantRecord(): current_tenant as the SDK reads it (T036); platformsRead(), membershipView() (FR-021)
lib/base/dm.ts                    # a credits 402 dispatches creditsexhausted before throwing; a 401/403 asks the session check
app/sso-login-complete/page.tsx   # resolveRedirectPath → the landing rule
app/platform/[tenantKey]/layout.tsx # the handler's onAddCredits; the follower
app/platform/[tenantKey]/admin/billing/page.tsx # the SDK's BillingTab with the sign-in return, or billing is off (CRED-17)
providers/iblai-providers.tsx     # 402 → reportCreditsExhausted; 403 → the session check; lock refresh after landing; current_tenant record + cookies (T036); TenantProvider inside PlatformGate (FR-021); the follower before a page is up (SWITCH-14)
components/
├── credit-exhaustion-handler.tsx # #323's handler (change-mode picker for admins); useOpenPlanPicker()
├── navbar/user-profile-button.tsx# onOrganizationsClick; platform row for live admins only
├── navbar/nav-bar.tsx            # passes the live-admin flag; the balance's picker returns through the sign-in page
├── platform/base-sidebar.tsx     # mainPlatformKey from the subscription config; the Admin mode switch in the phone drawer
├── platform/platform-gate.tsx     # NEW: the builder’s platforms, read before the SDK’s provider; a list that doesn’t load, named with Try again (FR-021)
├── settings/settings-page.tsx    # Members' credit limits: BillingTab returns through the sign-in page
└── project/
    ├── chat-pane.tsx             # 402 dispatches the event; mainTenantKey from the subscription config
    ├── status-bar.tsx            # Add credits → useOpenPlanPicker(); the busy-tab switch line (FR-014)
    └── workspace.tsx             # holds the follower while busy (FR-014)
messages/en.json                  # Project.switchedElsewhere, Project.goThere; PlatformGate.*
__tests__/                        # platform-switch, credits, dm 402 dispatch, tenant (currentTenantRecord, platformsRead, membershipView)
e2e/journeys/switch.journey.spec.ts    # NEW: SWITCH-*
e2e/journeys/credits.journey.spec.ts   # NEW: CRED-* (K10, M6, M7 move here under their IDs)
e2e/journeys/session.journey.spec.ts   # NEW: SESSION-*
e2e/coverage.json, e2e/COVERAGE.md     # ledger
```

**Structure Decision**: the existing single Next.js app; the rules in two small `lib/iblai/`
modules, unit-testable without React, as `lib/iblai/tenant.ts` is; the handler and the follower
hook as iblai/base#323 ships them.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|---|---|---|
| A per-tab `sessionStorage` switch mark, where constitution I names only the signed-out draft as a `sessionStorage` use | The chooser's return carries no path, so only the tab itself can know it started a switch (research.md R3) | Landing every pathless sign-in on the signed-in platform changes START-02 to START-04; `localStorage` is shared and banned; keeping `/start` keeps the bug. The maintainer may want a PATCH amendment naming this use |
