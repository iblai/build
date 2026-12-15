# Data Model: Switching Platforms and Running Out of Credits

Nothing new is stored on the platform. Three shapes live in the browser for one tab or one moment.

## Switch mark (per tab, `sessionStorage`)

| Field | Type | Rule |
|---|---|---|
| `from` | string | The platform the tab was on when Organizations was chosen (`routeTenant(pathname)`, else `resolveAppTenant()`) |
| `at` | number | `Date.now()` when written |

- Key: `base_platform_switch` (JSON).
- Written by `openOrganizationChooser` before the chooser opens; read and removed by the landing
  rule on every `/sso-login-complete`, whatever it decides.
- Honoured only when `Date.now() - at < 10 min` and the payload names a platform (`data.tenant`).

**Landing rule** (input: the path SsoLogin resolved — saved `redirect-to`, else `?redirect-path`,
else the default — `data.tenant`, mark):

| Mark | Resolved path is a page on `data.tenant`'s platform | Landing |
|---|---|---|
| valid | yes | that page (a saved page or a refresh wins over the mark) |
| valid | no | `/platform/<data.tenant>` |
| absent or expired | — | `safeRedirectPath(path, data)` as today |

## Follow signal (cross-tab, the SDK's `localStorage` session keys, read only)

| Event | Condition | Result |
|---|---|---|
| `storage` on `dm_token`, `newValue` set | `localStorage.tenant` ≠ route platform, tab on a platform route | idle tab: full navigation to `/platform/<tenant>`; busy tab: held — switch line with Go, follows once idle (FR-014) |
| `storage` on `dm_token` | same platform | nothing (a refresh) |
| `storage` on `tenant` only | — | nothing (a switch only started) |

Busy = a request running in the project workspace, or the composer holds an unsent message (the
same test as the existing `Project.leave` guard); the workspace hands it to the layout's follower
and reads back the platform it is held for. The follower doesn't wait on the SDK's switch lock: the
landing tab refreshes it (research.md R4). A held tab's refused writes surface through
`dmFetch`'s `PlatformError` and the project's error line, never as saved.

## Credits refusal (event `creditsexhausted`, `CustomEvent<CreditExhaustion>`)

| Field | From | Used for |
|---|---|---|
| `type` | `"credits.exhausted"` | — |
| `error`, `message` | the refusal's body | the SDK's toast |
| `pricing_table` | the refusal's body, when present | non-admins → plan picker |
| `audience` | embedded agent only | not read by Base (the SDK decides by role) |

Sources: the data layer's 402 handler, `dmFetch` (new), the builder chat's `on402Error` (new,
FR-009), an embedded agent; all but the agent through `reportCreditsExhausted`. Item-paywall bodies (`has_access`, `item_type`, `pricing`) are never
dispatched. Repeats within 1 s are dropped.

## Platform billing (read through the SDK)

`useGetAccountBillingInfoQuery({ platform_key })` → `free_trial: boolean`, `plan_key?: string |
null`, `platform_key`, `available_credits`.

`currentPlanKey = free_trial && platform_key === mainTenantKey ? null : plan_key ?? null`; a query
error → Billing page instead of the picker.

## Picker state (handler-local)

`closed → loading billing → open (change mode) → closed`; `loading billing → Billing page` on error;
`open → Billing page` on Add One-Time Credits (Admin mode switched on first); `open → open` on plan changed
(billing refetched).
