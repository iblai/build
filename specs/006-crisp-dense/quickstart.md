# Quickstart: Crisp and Dense

Prerequisites: the dev server (`pnpm dev`), `e2e/.env.development`.

1. `pnpm typecheck && pnpm test` — monogram and tone cover every case.
2. `npx playwright test --config e2e/playwright.config.ts --project=chromium e2e/journeys/dense.journey.spec.ts` — DENSE-01 to DENSE-12.
3. `pnpm e2e:coverage` — ≥ 95 %.
4. Headless Chrome at 1440 × 900 and 412 px: Projects shows ≥ 9 rows above the fold with pills; first content ≤ 150 px from the top on every page; Home shows recent projects and one row of templates; no glow outside Home and the landing page.
5. Before/after screenshots (outside the repo) and the URLs to the maintainer.
