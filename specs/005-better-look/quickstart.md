# Quickstart: A Better-Looking Base

Prerequisites: `pnpm install --ignore-scripts`, `e2e/.env.development` (`pnpm e2e:accounts`), each account in its own Chrome profile signed in by hand (constitution V), the dev server (`pnpm dev`).

1. `pnpm typecheck && pnpm test` — template covers use palette colours only; `SECTIONS` holds four.
2. A Chrome pass drives POLISH-01 to POLISH-10 and the rewritten SET checkpoints, following `e2e/journeys/polish.journey.spec.ts` and `e2e/journeys/settings.journey.spec.ts` (quickstart 001, "The Chrome pass") — each passes.
3. `pnpm e2e:coverage` — ≥ 95 %, the ledger lists the POLISH journey.
4. Touch test (`/iblai-vibe-ops-test`), through `claude --chrome` at 1440 and 412 px: Home, Projects, Templates, Settings (each section), the landing page. Expect one navigation per destination, a named top bar, a large header, a glow without rings, solid Start, coloured template covers, row-shaped skeletons, no lone word in the headline.
5. Before/after screenshots of the five pages go to the maintainer (SC-004).
