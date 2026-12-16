# Quickstart: Validating the Switch and the Credits Picker

## Prerequisites

- `iblai.env` and `.env.local` connected to the test platform; `pnpm e2e:accounts` has made the
  admin, second admin and member (password accounts, no emailed codes), each in its own Chrome
  profile, signed in by hand (constitution V).
- For the touch test of SWITCH-02 with a real chooser: one password account that administers two
  platforms (the e2e accounts are on one platform plus `main`, research.md R8), in its own profile.
- Credits are never spent: refusals are dispatched as `creditsexhausted` or answered with a 402 by
  a `window.fetch` patch in the page.

## Automated

```bash
pnpm typecheck
rtk proxy ./node_modules/.bin/oxlint --max-warnings 0
pnpm test                                  # __tests__/platform-switch, credits, dm
pnpm e2e:coverage                          # ≥ 95 %, ledger includes every SWITCH-*/CRED-* ID
```

Nothing runs the journeys (constitution V): a Chrome pass drives every SWITCH-* and CRED-*
checkpoint, following its test in `e2e/journeys/switch.journey.spec.ts` or
`e2e/journeys/credits.journey.spec.ts` (quickstart 001, "The Chrome pass").

## Touch test (through `claude --chrome`, one action at a time)

1. Admin on platform A Home → profile menu → **Organizations**: a tab opens on the chooser; pick B →
   the first tab shows B's Home, B in the top bar (SWITCH-01/02).
2. Repeat from a project page (SWITCH-03), then pick ibl.ai's shared platform (SWITCH-05), then close
   the chooser without picking (SWITCH-06).
3. Two tabs on A; switch in one → the other shows B within 5 s (SWITCH-09); start a request in a
   project tab first: it stays with the switch line and Go, and follows once the request ends (SWITCH-11).
4. Admin, Admin mode, any page → dispatch a `creditsexhausted` event in the console → "Change Your
   Plan" with the current plan marked (CRED-01); Add credits → Billing (CRED-02); repeat in User
   mode (CRED-07).
5. Member → the same event → "Your organization has run out of credits" (CRED-13).
6. At 412 px: steps 1 and 4 (SWITCH-08, CRED-09).
7. The console shows no new errors besides the known 400 "No credit account supported for this
   platform." on platforms without a credit account.
