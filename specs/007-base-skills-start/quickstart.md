# Quickstart: Validate Spec 007

## Prerequisites

- The dev server: `PORT=3001 pnpm dev --port 3001`.
- The test accounts: `pnpm e2e:accounts`. The admin account is an admin of `PLAYWRIGHT_PLATFORM`, in its own Chrome profile signed in by hand (constitution V).
- The test platform's machines accept the `public` profile. Probed on 2026-12-05 (research.md R2).

## 1. Nothing of the starter is left in Base (SEED-10, FR-002, FR-003)

```bash
rg -n 'base-starter|pack-starter|STARTER_UPLOAD|starterFile' -g '!specs/**' -g '!__tests__/**' -g '!e2e/**'   # expect no hits; tests name it only to check it is gone or to read an older turn
ls starter public/base-starter.zip                                         # expect "No such file"
curl -s -o /dev/null -w '%{http_code}\n' http://localhost:3001/base-starter.zip   # expect 404
```

## 2. Unit tests (prompts, setup, check parsing)

```bash
pnpm test
```

Expect `base-prompts` to assert every obligation in [contracts/agent-instructions.md](contracts/agent-instructions.md). Expect `base-setup` to cover:
- `public` egress;
- the check re-running on a version change;
- `SkillsUnreachable` for an output without the nonce or with `skills=0`.

## 3. Setup on a platform (SEED-06 to SEED-08)

A Chrome pass drives SEED-06 to SEED-08 on `http://localhost:3001`, following `e2e/journeys/seed.journey.spec.ts` (quickstart 001, "The Chrome pass"). SEED-08's check output answers the chat's socket (`routeWebSocket`): a `WebSocket` patch set in the page before Start building.

Expect:
- Setup brings the agent up to date (the builder version changed), and the check fetches the skills.
- A stubbed check output without the nonce shows the `SkillsUnreachable` text, and no build starts.

## 4. A build with no attachment (SEED-01 to SEED-05, SEED-11)

A Chrome pass drives SEED-01 to SEED-05 and SEED-11 on `http://localhost:3001`, following `e2e/journeys/start.journey.spec.ts`, `e2e/journeys/build.journey.spec.ts` and `e2e/journeys/preview.journey.spec.ts`.

Expect:
- The composer and the sent first message show no file.
- The chat shows the clone.
- The version builds on hosting and opens in the preview.
- A project started before the change takes another request and keeps its earlier changes.

## 5. Gates

```bash
pnpm typecheck && rtk proxy ./node_modules/.bin/oxlint --max-warnings 0 && pnpm build && pnpm e2e:coverage
```
