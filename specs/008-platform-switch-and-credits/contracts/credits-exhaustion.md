# Contract: Credits Exhaustion

## One handler, one event

`CreditExhaustionHandler` (iblai/base#323's, `components/credit-exhaustion-handler.tsx`) is mounted
once, in `app/platform/[tenantKey]/layout.tsx`, and is the only listener for `creditsexhausted` on
`document`. Every source dispatches the same event:

| Source | Where | Body |
|---|---|---|
| Data-layer REST 402 | `providers/iblai-providers.tsx` (exists), through `reportCreditsExhausted` | the 402 body |
| Base's own calls | `lib/base/dm.ts#dmFetch` (new), through `reportCreditsExhausted` | the 402 body |
| Builder chat | `components/project/chat-pane.tsx` `on402Error` (new, FR-009) | `{ type: "credits.exhausted" }` plus what the SDK passes |
| Embedded agent | `<agent-ai handlecreditexhaustion>` (exists) | the agent's frame |

Not dispatched: item-paywall bodies (`has_access`, `item_type`, `pricing`; `isItemPaywall`).

## Helpers (`lib/iblai/credits.ts`, re-exported by the handler)

```ts
CREDIT_EXHAUSTION_EVENT = "creditsexhausted"
reportCreditsExhausted(data?: Record<string, unknown>): void
  // one cancelable CustomEvent, detail { type: "credits.exhausted", ...data };
  // logs "[ibl.ai] Out of credits, but no CreditExhaustionHandler is mounted." when none handles it
isItemPaywall(body: unknown): boolean
```

## The handler

```tsx
<CreditExhaustionHandler onAddCredits={() => { setAdminMode(true); router.push(platformPath("/admin/billing")); }} />
useOpenPlanPicker(): () => void   // billing on: the picker; billing off: the provider's openBillingTab
```

- `use402ErrorCheck({ navigateToAdminBilling: stripeEnabled ? openPicker : undefined })`: the SDK's
  admin branch opens the picker; with billing off it calls the provider's `openBillingTab`
  (`/platform/<key>/admin/billing`), which the layout bounces for an admin in User mode, as #323's
  starter does (raised on #323, not changed here: the two stay one shape).
- For an admin the picker waits for `useGetAccountBillingInfoQuery({ platform_key:
  resolveAppTenant() })`, skipped until it opens; an error closes it and calls `onAddCredits`
  (Billing).
- Repeats within 1 s are one refusal; a handled event is `preventDefault`ed.

## What each role sees (the SDK decides the role in `use402ErrorCheck`)

| Who | Toast | Then |
|---|---|---|
| Apple build without in-app purchase | the SDK's | `AppleRestrictionModal` |
| Admin, billing on and readable | admin's | `UpgradePackageModal` change mode: `currentPlanKey` (data-model.md), `onPlanChanged` → refetch billing, `onAddCredits` ("Add One-Time Credits") → close, Admin mode on, Billing; the same in User mode |
| Admin, billing unreadable | admin's | Billing page, Admin mode on |
| Admin, billing off | admin's | Billing page (the provider's `openBillingTab`; in User mode the layout sends them Home) |
| Non-admin with a pricing table, or on a free trial | trial | `UpgradePackageModal` picker mode: the SDK's four cards, "Choose Your Plan"; never a checkout of Base's own |
| Non-admin of an advertising platform (the current platform's `is_advertising`, billing on) | advertising | picker mode |
| Everyone else | member's | `ContactAdminModal` ("Your organization has run out of credits", Contact Now) |

Both picker modes pass `redirectUrl={loginReturnUrl()}`,
`mainPlatformKey={useSubscriptionConfig().mainTenantKey}`, `sourcePlatformKey={resolveAppTenant()}`,
`currentUserEmail={getUserEmail()}`.

## Project lines (kept, Base's own words)

| Refusal | Line | Action |
|---|---|---|
| Builder request | `Project.refused` | Add credits → `useOpenPlanPicker()` |
| Publish / take down | `Errors.credits` in the publish dialog | — (the handler's next step) |
| Preview deploy | `Errors.credits` on the version | Try again |

`<Chat>`'s `navigateToAdminBilling` (the spend-cap toast's Open Billing) stays the Billing page.
