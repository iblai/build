# Research: Switching Platforms and Running Out of Credits

All findings were checked on 2026-12-09 against the installed SDK (`@iblai/iblai-js` 3.1.0 →
`@iblai/web-utils` 3.0.2, `@iblai/web-containers` 2.1.0, `@iblai/data-layer` 2.1.0, from
`pnpm-lock.yaml`) and the published latest (`@iblai/iblai-js` 4.2.1 → web-utils 3.3.0,
web-containers 3.2.1, data-layer 2.4.1), Base at `2eb0567` plus its uncommitted tree, and the CRM
revamp at `67e2da9`.

## R1 — What Base already has

- **Organizations item**: `components/navbar/user-profile-button.tsx` passes
  `showOrganizationsLink={true}`, `authURL`, `tenantKey` and no `onOrganizationsClick`, so the
  SDK's default runs: `openTenantSwitcher({ authUrl: authURL, tenant: tenantKey, popup: true })`
  (web-containers 2.1.0 `dist/esm/components/user-profile-dropdown/index.js:104-110`).
- **Platform row**: `showTenantSwitcher={isAdmin}` — the raw admin flag, so an admin in User mode
  still sees the row that opens the platform's settings.
- **Landing**: `app/sso-login-complete/page.tsx` mounts `SsoLogin` with
  `defaultRedirectPath="/start"`, `onLoginSuccess` writing `app_tenant`, and
  `resolveRedirectPath={safeRedirectPath}`; `safeRedirectPath` (`lib/iblai/auth-utils.ts`) sends a
  path naming another platform to `/start`. `/start` (`lib/base/start.ts#startRoute`) goes straight
  to the one buildable platform or lists several, so a switch to B can end on A (when B is not
  buildable and A is) or on the list again.
- **Other tabs**: nothing listens for another tab's sign-in. The providers already hand the URL's
  platform to `TenantProvider` (`requestedTenant`) and refuse `main` and platforms the user isn't on
  before that (`platformRefusal`, QA fix for `smooth show db2b09ba`).
- **Credits handler**: `components/credit-exhaustion-handler.tsx` is byte-identical to the
  vibe-starter asset in `iblai/base` (`skills/billing/iblai-vibe-credit-exhaustion/assets/
  credit-exhaustion-handler.tsx`, base@dced8838; `diff` exits 0). It listens for `creditsexhausted`,
  drops repeats within 1 s, calls `handle402Error`, and renders `UpgradePackageModal` (picker mode:
  no `currentPlanKey`), `ContactAdminModal` and `AppleRestrictionModal`. `redirectUrl` is
  `loginReturnUrl()`, `mainPlatformKey` is `useSubscriptionConfig().mainTenantKey`.
- **Providers**: `openBillingTab` pushes `/platform/<key>/admin/billing`; the data layer's `402`
  handler dispatches `creditsexhausted` for credits 402s and skips item-paywall 402s
  (`has_access`, `item_type`, `pricing`).
- **Base's own 402 paths** (none reach the handler today):
  - Builder chat: `components/project/chat-pane.tsx` overrides `<Chat>`'s `on402Error`, so the
    SDK's `use402ErrorCheck` never runs; `workspace.tsx` records the outcome
    `refused-for-credits` and `status-bar.tsx` shows "The platform refused the request: it’s out of
    credits." with an **Add credits** link to `/admin/billing` (BUILD-07).
  - Publish, take down and preview deploys go through `lib/base/dm.ts#dmFetch` (its own `fetch`,
    not the data layer): a 402 becomes `PlatformError(402, "credits")` and the UI shows
    `Errors.credits` ("This platform is out of credits.") with no next step.
- **`mainPlatformKey` from config**: `components/platform/base-sidebar.tsx`
  (`PlatformAccountSheet mainPlatformKey={config.mainTenantKey()}`) and `chat-pane.tsx`
  (`mainTenantKey: config.mainTenantKey()`) read `NEXT_PUBLIC_MAIN_TENANT_KEY`, which is `main` in
  `.env.local` and `.env.example`. Equal today, but not the rule (FR-016).

## R2 — The SDK's behaviour did not change between Base's pin and the latest

- `use402ErrorCheck` in web-utils 3.0.2 and 3.3.0: identical source (63 lines each, `diff` empty).
  Branches: toast; `hostHandlesCreditExhaustion` inside a frame → hand to host; Apple without
  in-app purchase → restriction modal; `isAdmin` → `navigateToAdminBilling ?? openBillingTab`;
  trial (`!isAdmin && (pricing table || useUserIsOnTrial())`) or advertising org → picker; else
  contact-admin.
- `openTenantSwitcher` in 3.0.2 and 3.3.0: identical (`diff` empty). Inside a frame it posts
  `{ tenantSwitch: true, chooserUrl }`; with `popup` and not Tauri it opens the named window and
  falls back to in-place navigation when blocked.
- `UpgradePackageModal` already takes `currentPlanKey`, `onPlanChanged`, `onAddCredits` in
  web-containers 2.1.0 (`dist/index.d.ts:5078-5126`) and in 3.2.1. `AddCreditsModal` is not in
  3.2.1's `dist/index.d.ts` (0 matches).
- `useGetAccountBillingInfoQuery` (data-layer 2.1.0) returns `free_trial: boolean`,
  `plan_key?: string | null`, `available_credits`.
- `refreshTenantSwitchLock`, `isTenantSwitchInProgress`, `deleteCookieOnAllDomains`,
  `useTenantSwitchSync` are exported by web-utils 3.0.2.

**Finding**: nothing in this feature needs a newer SDK: every API it uses exists at the pin, with the
same behaviour as the latest.

**Decision (maintainer, 2026-12-10)**: bump to `@iblai/iblai-js` 3.6.0, the vibe-starter's pin
(web-utils 3.2.0, web-containers 2.6.0, data-layer 2.4.0, mcp 2.4.0), with the starter's
`pnpm-workspace.yaml` floors (`dompurify@3`, `cross-spawn@7`, `minimatch@10` ^11.0.8), installed
with `pnpm add @iblai/iblai-js@3.6.0 --ignore-scripts` (a bare `^3.6.0` resolves 3.12.0). Checked
on 3.6.0 (2026-12-10): `use402ErrorCheck` still sends an admin to `navigateToAdminBilling ??
openBillingTab`; `openTenantSwitcher` is on the React-free `web-utils/auth` path; `SsoLogin`
(`dist/esm/components/sso-login.js`) writes the payload's keys and `tenant` in one task, calls
`resolveRedirectPath(path, data)` and navigates with `window.location.href`; `UpgradePackageModal`
takes `currentPlanKey`, `onPlanChanged`, `onAddCredits`. **Alternatives**: stay on 3.1.0 (Base five
minors behind the starter); the latest 4.2.3 (two majors of web-containers, which the starter isn't
on; earlier jumps broke hosts in places the release notes didn't name, `smooth show aa9834e2`).

## R3 — Landing a switch on the chosen Home

`SsoLogin` (web-containers 2.1.0 `dist/esm/components/sso-login.js:114-136`) stores the payload,
calls `onLoginSuccess`, then takes `localStorage['redirect-to'] || ?redirect-path || default`,
passes it through `resolveRedirectPath(path, data)`, removes the saved path and navigates. The
chooser's address is `<auth>/me?action=switch-tenant&redirect-to=<origin>&tenant=<key>&popup=1`
and carries no path (`smooth show ef79c4d7`), so a switch landing and an ordinary sign-in landing
look the same to the page.

**Decision**: Base passes `onOrganizationsClick`, which records a one-shot switch mark for this tab
(the platform it left and the time) in `sessionStorage`, then calls the SDK's
`openTenantSwitcher({ authUrl, tenant, popup: true })`. `resolveRedirectPath` reads and always
clears the mark; when it is present and younger than 10 minutes, the landing is
`/platform/<data.tenant>` (Home), unless the page SsoLogin resolved (the saved `redirect-to`, else
an explicit `?redirect-path=`) is on `data.tenant`'s platform, which then wins: an expired-session
refresh or a 401's re-sign-in keeps its page even when an abandoned chooser left a mark. Without a mark,
landing is unchanged (`safeRedirectPath`).

**Rationale**: the opener tab (web) and the in-place tab (desktop, blocked popup) are the same
browsing context, so `sessionStorage` survives the round trip; it is per tab, so another tab's
ordinary sign-in is unaffected; it holds no user data. This is the CRM's pattern
(`lib/iblai/auth-utils.ts#openOrganizationChooser` sets `SWITCH_FROM` in `sessionStorage`).

**Alternatives rejected**: (a) send every sign-in without a saved path to
`/platform/<data.tenant>` — changes START-02 to START-04 (the platform list after sign-in);
(b) keep `/start` — the double choice and the wrong platform this feature removes; (c) a mark in
`localStorage` — shared by tabs, and constitution I bans Base's data there.

## R4 — Following a switch made in another tab

The CRM's `hooks/use-follow-tenant-switch.ts` (crm `e40b200`, `fa41be5`): on a `storage` event for
`dm_token` with a new value, read `tenant`; when it differs from the route's platform,
`window.location.assign(<platform Home>)`. `fa41be5` keyed it on the token, because `tenant` alone
is written when a switch only starts.

`SsoLogin` writes the payload's keys and then `tenant` synchronously in one task, before its 100 ms
wait and before `onLoginSuccess` writes Base's `app_tenant`. A `storage` event is handled after
that task, so reading `tenant` in the handler sees the new platform; `app_tenant` may still be the
old one then, so the follower MUST read `tenant`, not `resolveAppTenant()`. Per-tab auth
(`NEXT_PUBLIC_IBL_PER_TAB_AUTH`) is off in Base (no match in `.env*`, `next.config.ts`, `lib/`), so
the session is shared by tabs.

**Decision (revised 2026-12-10)**: iblai/base#323's `useFollowPlatformSwitch(routeOrg, busy,
home)` (`skills/start/iblai-vibe-auth/assets/use-follow-platform-switch.ts`), the CRM's rule plus
the hold: it returns the platform it is holding for, and navigates with
`window.location.assign(home(org))` once `busy` is false. It is called in the platform layout with
the route's platform and `/platform/<key>` as home; the project workspace hands it its busy flag
and reads the held platform through a small context. It does not wait on
`isTenantSwitchInProgress()`: the landing tab refreshes that lock, so waiting on it would hold every
other tab past SWITCH-09's 5 s. The landing tab clears the `ibl_tenant_switching` cookie and calls
`refreshTenantSwitchLock()` (as the CRM's providers do) so a stale tab's `TenantProvider` can't
switch the session back (FR-006). A tab with a running request or an unsent message follows the
maintainer's answer to FR-014: stay, show the switch line with Go, follow once idle (R7).

## R5 — The admin's picker

**Decision (revised 2026-12-10, maintainer: match iblai/base#323)**: Base's
`CreditExhaustionHandler` is #323's (`skills/billing/iblai-vibe-credit-exhaustion/assets/
credit-exhaustion-handler.tsx`, base@657950c0). It passes `use402ErrorCheck({
navigateToAdminBilling })` a function that opens the picker (`setOpenPricingModal(true)`) when
billing is on, so the SDK's admin branch opens it; with billing off it passes nothing and the SDK
calls the provider's `openBillingTab` (Billing). For an admin in User mode the layout bounces that
to Home, in #323's starter as here; it is raised on #323 rather than changed in Base alone, so the
two handlers stay one shape. For an admin the picker waits for
`useGetAccountBillingInfoQuery({ platform_key: resolveAppTenant() })` (skipped until it opens), so
it never opens as Choose Your Plan and then switches; an error (including 400 "No credit account
supported for this platform.", `smooth show 21a572d9`) closes it and opens Billing (CRED-06);
otherwise `currentPlanKey = billing.free_trial && billing.platform_key === mainTenantKey ? null :
billing.plan_key`. `onPlanChanged` refetches the billing info (the top bar's `CreditBalance` and
the project's balance read the same query, `smooth show 694d66a9`). Its `onAddCredits` prop is
Base's way to Billing: the layout passes one that turns Admin mode on
(`setAdminMode(true)`, since the layout bounces `/admin/*` in User mode) and pushes
`/platform/<key>/admin/billing`. Handled events are `preventDefault`ed, so
`reportCreditsExhausted` logs "[ibl.ai] Out of credits, but no CreditExhaustionHandler is
mounted." when nothing handles one (a loud failure, never nothing). Base's one addition is
`useOpenPlanPicker()`, the status bar's Add credits: the picker with billing on, else
`openBillingTab`. The event helpers live in `lib/iblai/credits.ts` (re-exported by the handler,
whose public surface stays #323's) so `lib/base/dm.ts` can dispatch without importing a component.

**Rationale**: the maintainer's answer; Base's handler and the starter's stay one shape, closing
the spec's follow-up; one handler mounted once keeps every source on one path; the SDK keeps
deciding who is an admin.

**Alternatives rejected**: the opener registry this plan first had (`lib/iblai/change-plan.ts`) — a
second shape of the same handler; opening `AddCreditsModal` in place — not exported by the SDK
(Waiting on the Platform).

## R6 — Base's own refusals reach the handler

**Decision**: `dmFetch` calls `reportCreditsExhausted(body)` (skipping item-paywall bodies, as the
providers do) before throwing `PlatformError(402)`; the builder chat's `on402Error` calls it too
(FR-009, maintainer 2026-12-10: the picker opens at once). The 1 s repeat window keeps one picker
per refusal. The project's own lines (status bar, publish dialog, version) stay; the status bar's
**Add credits** calls `useOpenPlanPicker()` instead of linking to Billing.

`<Chat>`'s `navigateToAdminBilling` stays the Billing page: web-containers 2.1.0 and 2.6.0 call it
only from the spend-cap toast's Open Billing (`dist/esm/components/chat/index.js`), and a spend
limit is no plan; the starter keeps it on Billing too. (Base overrides `on402Error`, so the chat's
own `use402ErrorCheck` never uses it.)

## R7 — The maintainer's answers

FR-014 is answered (maintainer, 2026-12-09): a busy tab stays with "You switched to {platform} in
another tab." and Go, and follows once idle. Its writes run on the new platform's session; any the
old platform refuses reach Base's existing `errorText` path (`dmFetch` → `PlatformError`) and show
in the project, never as saved. The rest (maintainer, 2026-12-10):

| Fork | Answer | Why it was asked |
|---|---|---|
| FR-009 builder chat | Open the picker at once; status line and Add credits stay | Every other refusal opens it; this one could have waited for a click |
| FR-018 SDK | 3.6.0, the starter's pin | R2: no behaviour difference, but Base sat five minors behind the starter |
| Handler and follower | iblai/base#323's, now | #323 (open) rewrote the starter's handler after this plan was made |

## R8 — Testing without a second buildable platform

`e2e/create-accounts.mjs` makes three accounts on one platform (`PLATFORM`); every account is also
in `main`. So journeys test the landing rule with the real `/sso-login-complete` and a payload built
from the signed-in session, the platform set to `main` (SWITCH-05) or to the same platform
(SWITCH-02's landing on Home), and the follower with two pages in one context. The chooser round
trip to a second buildable platform is the touch test's (quickstart.md), with an account that
administers two platforms. Credits flows keep dispatching `creditsexhausted` by hand (no credits
spent) and answer Base's own calls with a routed 402.

## R9 — Found while implementing

- **Admins were handed the member's notice.** The SDK's `useIsAdmin()`, `useUserIsOnTrial()` and
  `useUserIsOnAdvertisingTenant()` read `current_tenant` as the provider's record
  (`{ key, is_admin, is_advertising, … }`); Base's `saveCurrentTenant` stored the bare key, so
  `useIsAdmin()` was false for everyone and an admin out of credits got "Your organization has run
  out of credits" (seen live on the pre-008 build). iblai/base#323's starter stores the key the
  same way. Base now stores the record (`currentTenantRecord` in `lib/iblai/tenant.ts`) and calls
  `syncAuthToCookies` in the same step: the AuthProvider's 2 s cookie sync compares the
  `ibl_current_tenant` cookie with `current_tenant`, and a mismatch sends the tab to sign in.
- **The held line names the platform from this tab's list.** The other tab's sign-in removes
  `tenants` before the follower hears the new token, so the layout names the platform from the
  list it loaded with (`HeldFor` in `lib/iblai/platform-switch-hold.tsx`), never the bare key.
- **Billing off, in User mode, bounced home.** `openBillingTab` pushes `/admin/billing`, which the
  layout's admin guard sends home outside Admin mode, so the admin saw a toast and no Billing.
  With billing off the handler now takes `onAddCredits` (Admin mode on, then Billing), as Add
  One-Time Credits does in CRED-07, and the status bar's Add credits turns Admin mode on first.
  #323's handler has the same gap.
- **The test platform has no credit account**: its billing read answers 400 "No credit account
  supported for this platform.", so every journey that needs a plan routes that read (BUILD-07
  included), and CRED-06 is that answer itself.
- **The SDK's own queries hand a 402 over about 31 s late.** data-layer 2.4.0 (as 2.1.0) retries
  its service queries on every status but 400, 401 and 403 (`NEVER_RETRY_STATUSES`), five times
  with a 1 s doubling backoff, and calls the 402 handler only after the last one; its base-query
  path treats a 402 as a hard block. So a refused unread count reaches the handler about 31 s
  after the platform refused it (CRED-02 keeps it refused), short of SC-003's 2 s; Base's own
  calls, the builder chat and an embedded agent reach it at once.
- **Two refusals within a second are one.** The handler's 1 s window (#323's: one REST 402 can
  reach the data layer's handler twice) also merges two real refusals that close together, so
  the journeys pause 1.5 s between refusals (CRED-03, CRED-04, CRED-12), as a person would.
- **A route outliving its test failed the next one.** T033's first run lost the build-roles file:
  a `seedVersions` route from the build-failures journey was still reading platform metadata when
  its test ended, and its `route.fetch` threw "Test ended" into BUILD-14's setup, so the file's
  other tests didn't run. A throwaway two-test spec reproduced it; the journeys' shared fixture now
  ends each test with `page.unrouteAll({ behavior: 'ignoreErrors' })`, and the repro passed 3 of 3.
  Pages a journey opens itself (`browser.newPage()`) keep their routes until they close.

## R10 — A dead session answered 403 (maintainer, 2026-12-11)

The platform answers a session it no longer accepts 403 `{"detail":"Invalid token."}` on every view
whose first authenticator is `SessionAuthentication` (the DM's default classes, since iblai-dm-pro
`c94aa12c4`), and 401 only on views that set their own classes, `recently-accessed-mentors` among
them (iblai-platform#3111, `smooth show fa7d379c 167e1792`). Base registered only a `401` handler
with the data layer, and `dmFetch` read every 403 as `forbidden`.

**Decision**: iblai/base#323's session check, byte-identical (`lib/iblai/session-check.ts`, base
`8e1af056`): after a refusal, one `GET <dm>/api/ai-mentor/orgs/<platform>/users/<username>/recently-accessed-mentors/`
with the session's token, no cookies and a 10 s limit, shared by the refusals that arrive together;
only its 401 signs in again, through `tokenRefreshUrl()` (the Auth SPA's `/login/complete`, back to
the same page). The data layer's `403` handler asks it, as #323's starter does. Base adds one call
site the starter doesn't need: `dmFetch` asks it on a 403 **and on a 401** before throwing, and
throws `signedOut` when the session ended, because Base's own calls never reach the data layer's
handlers (the CRM's base query asks the same way, `smooth show 62763d4e`). Asking on a 401 too, not
signing in on it outright, keeps a 401 that isn't about the session (a view wanting another
credential) from sending a live session round the sign-in service again and again.

**Alternatives rejected**: reading every 403 "Invalid token." as a 401 at `window.fetch` (the SIS's
removed translation, `smooth show ed5afb36`); waiting for #3111 (Base strands builders meanwhile).

## R11 — A list of the builder's platforms that doesn't load (QA Q2, 2026-12-15)

The SDK's provider (web-utils 3.2.0, `TenantProvider.determineWhichTenantToUse`) signs a builder
out when the platform doesn't answer `GET <dm>/api/core/users/platforms/`, reproduced live with
every read of it answered 500:

- The data layer asks six times over about 31 s (1, 2, 4, 8 and 16 s apart), then hands the
  provider `data: undefined`, which it takes for a builder on no platform.
- It asks to join the platform in the address (`POST …/platforms/self-link/`, four tries) and,
  when the join fails, calls its `redirectToAuthSpa(undefined, undefined, true)`: storage cleared,
  the sign-in service with `logout=1`. The second time in a tab (`tenant_access_attempt_<key>` in
  sessionStorage) it calls `onAuthFailure` instead and stays on its fallback. That is the prop's
  only call with `logout`; its other one is a switch on a public route.
- A failed re-read keeps RTK Query's last list (a rejected read sets only `status` and `error`) and
  the provider's lazy read returns it, so the sign-out needs a list this store never read.
- The provider shows its fallback until it has saved its own list (`saveUserTenants`), so the
  layout's refusal reads a fresh `tenants`.

**Decision** (maintainer): guard in Base, as the SIS does. `PlatformGate` reads the list with the
data layer's `useUserPlatformsQuery({ username })`, the same cache entry as the provider's read,
before the provider mounts on a platform route: the loading screen while it reads, `PlatformRefused`
when it lacks the platform, and a list that didn't load named with Try again, even with an older
list on hand, as the SIS does. A 403 waits for the session check (R10). The provider's
`redirectToAuthSpa` with `logout` and its `onAuthFailure` show the same failure. The rule is
`membershipView` and `platformsRead` in `lib/iblai/tenant.ts`.

**Alternatives rejected**: waiting for the SDK (builders signed out meanwhile); counting a list on
hand as answered after a failed read (the SIS doesn't, and a switch reloads the page, so no switch
has one).

## R12 — A switch that finishes while another tab is loading (QA Q3, 2026-12-16)

Found by hand on a live session with the sign-in service's real chooser, then made on purpose by
holding a second tab's read of the list of platforms while a pick finished in the first:

- The follower (`useFollowPlatformSwitch`) was mounted only by the platform layout, so a tab behind
  the providers' or the gate's loading screen heard the new `dm_token` with nobody listening.
- `providers/iblai-providers.tsx` hands the SDK's provider `resolveAppTenant()`, the platform in the
  address, as `currentTenant`. The provider then sees no mismatch and saves that platform as the
  session's (`saveCurrentTenant`), in place: no trip to the sign-in service, no new `dm_token`. The
  other platform's token goes on working for the builder's own platform (the list of projects 200).
  So the loading tab opened the old platform and put the session back, and no other tab was told.
- The real sign-in return does write a new `dm_token` for the chosen platform, so a settled tab
  follows a real switch (9 ms and 11 ms after the token) without the padding the journeys use (R8).

**Decision** (maintainer, 2026-12-16): fix in Base. The providers mount
`useFollowPlatformSwitchBeforePage` from the tab's first render, with the same rule (`followTarget`)
behind `followBeforePage`: it follows at once, since no page is up to hold work, and stands down
while a platform page's own follower is mounted (FR-014 stays the page's to decide). It also moves a
tab that sits on a platform Base refuses.

**Left as it is**: a tab that starts to run only after the switch finished (opened, reloaded, or
restored by the browser on the old platform's address) opens that platform, and the session becomes
that platform's again without a word to the other tabs. The address deciding is Base's rule
(Principle II), and nothing in the page's storage tells such a tab from one the builder opened on
purpose.

**Alternatives rejected**: one follower moved up to the providers, with the pages' holds handed down
(a wider change to #323's hook for the same result); comparing the session's platform with the
address when a page mounts (it would send a builder who opens another platform's address back to
the one they left).
