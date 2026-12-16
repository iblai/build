# Quickstart: The Workspace Around Projects

## Prerequisites

`pnpm install --ignore-scripts`; `e2e/.env.development` from `pnpm e2e:accounts` (an admin and a
member of the test platform), each in its own Chrome profile, signed in by hand (constitution V).

## Gates

```bash
pnpm typecheck
rtk proxy ./node_modules/.bin/oxlint --ignore-pattern 'starter/**' --max-warnings 0
pnpm test                 # unit: templates filter, search debounce, onboarding validation
pnpm build
pnpm e2e:coverage         # every journey ID below has a checkpoint
pnpm qa:check
```

## Journeys

| File | IDs | Account |
|---|---|---|
| `e2e/journeys/home.journey.spec.ts` | HOME-01–04, TPL-01–06 | admin |
| `e2e/journeys/navigate.journey.spec.ts` | NAV-01–05, FIND-01–04 | admin, phone |
| `e2e/journeys/onboarding.journey.spec.ts` | ONB-01–08 | admin (its onboarding key removed first) |
| `e2e/journeys/settings.journey.spec.ts` | SET-01–08 | admin, member |
| `e2e/journeys/connectors.journey.spec.ts` | CONN-01–09 | admin, member |
| `e2e/journeys/automations.journey.spec.ts` | AUTO-01–06 | admin, member |

Nothing runs these files (constitution V): a Chrome pass drives each checkpoint by its test, in
the profile of the account named, the phone ones at 412 px (quickstart 001, "The Chrome pass").
Expected: every checkpoint passes; anything an admin creates (a key, a task, a connector) is
removed as its journey removes it; projects carry `E2E` in their names for the sweep
(`e2e/sweep.mjs`).

## Touch test

Through `claude --chrome`, in the admin's profile, one action at a time: Home, a template to
version 1, Search, Projects' two tabs, each Settings section, Connectors, Automations, onboarding
on a reset account; 412 px for each.
