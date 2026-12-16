# Quickstart: validating Describe, Build, Publish

How to prove feature 001 works, end to end, on a real platform. Journey IDs are the spec's; each
has exactly one e2e test titled after it.

## Prerequisites

1. A throwaway ibl.ai platform where you are an admin (never `main`), connected with
   `/iblai-vibe-connect` from this folder, which writes `iblai.env` and `.env.local`.
2. Credits on that platform.
3. Two test accounts on it, an admin and a member: `pnpm e2e:accounts`.
4. Google Chrome with one profile per test account, each with the Claude in Chrome extension and
   signed in to claude.ai, and a Claude Code session started with `claude --chrome`. The sign-in
   app's bot check refuses a sign-in sent by automation, so you sign each profile in to Base by
   hand (constitution V).
5. Agents' machines on that platform: the first implementation task's probe (R-B0). If it fails,
   stop here; the feature waits on the platform.

## Run it

```bash
pnpm install --ignore-scripts
pnpm dev                      # http://localhost:3000
```

## Walk the loop by hand

| Step | Expect | Journeys |
|---|---|---|
| Signed out, open `/`, type a description, start | sign-in, then a new project on your platform with the description waiting | START-01, START-02 |
| Start it | first use on the platform: Base sets itself up and says so; the chat shows the agent's work, its running time and the platform's balance | BUILD-05, BUILD-01, BUILD-04, BUILD-06 |
| Wait for the request to finish | version 1 with what was built and the files changed; a few minutes later the preview shows it, and the address says anyone with it can open it | BUILD-02, PREV-04 |
| Ask for one change | the preview keeps version 1 until version 2 is ready | BUILD-03 |
| Switch widths, pick a page, refresh, open in a new tab, sign in there | each works; sign-in happens in the version's own tab | PREV-01…05 |
| Publish, choosing an address | live at `https://<address>.<zone>`, where sign-in works | PUB-01, PUB-04 |
| Ask for another change, then publish the changes | "changes not published", then live at the same address | PUB-05 |
| Take it down and confirm | the address stops serving the app; the project stays | PUB-06 |
| Open the projects list | every project on the platform, newest first, with its state | PROJ-01, PROJ-02 |
| As the member, open Base on that platform | "building here needs an admin"; no project shown | PROJ-06, BUILD-14, PUB-09 |

## Gates (constitution V and VI)

```bash
pnpm typecheck && pnpm lint && pnpm test   # unit tests, ≥ 95 % lines on changed files
pnpm build
pnpm e2e:coverage                          # ≥ 95 % of app lines, ≥ 6 checkpoints per 1,000
pnpm qa:check                              # every QA finding answered
```

## The Chrome pass

Claude drives the running build live in Chrome through `claude --chrome`
(`/iblai-vibe-ops-test`, "Touch test in the browser"), one action at a time; nothing runs
Playwright (constitution V):

1. Every checkpoint the change touches, in full, following its test in `e2e/journeys/` as the
   written steps and expectations. A request a step routes (`page.route`, `route.fulfill`) is
   answered by a `window.fetch` patch in the page, and a socket it routes (`routeWebSocket`) by a
   `WebSocket` patch set before the socket opens; a stub the page can't take leaves its checkpoint
   not driven, and the report says so. A fixture's platform call is made from a script that
   prints no token.
2. Every sidebar page as the admin and as the member, and the landing page signed out, with the
   console and the network read.
3. The phone: the window resized to 412 pixels, `innerWidth` read and reported.
4. The sweep: on a freshly loaded page of the test platform in the admin's profile, `e2e/sweep.mjs`
   through the JavaScript tool lists the account's `E2E …` projects with their hosting and
   records; `(true)` on its last line removes them, on the maintainer's word.

Before the first action in each profile, read the account the app shows: it must be the e2e
account that profile is for. A pass over every checkpoint runs when the maintainer asks.

## What "done" names

The announcement names the Chrome pass it relies on (the build, the checkpoints driven, the pages
opened and the findings) and the platform's probe result. A green build without that pass is not
done.

## Runs

**2026-12-04**, on the test platform as its admin and member test accounts, against `pnpm dev`
(Next.js 16.4.5, Node 25.6.1) over the working tree on `c8bf039`, Playwright 1.64.1, headless
Chromium plus the `mobile` project:

- Machine probe (R-B0): passed live, BUILD-05.
- `pnpm test:e2e`, the whole suite, 1.2 h: 65 passed, 3 failed, 1 skipped, 2 did not run.
  PROJ-05 skips: no test account administers two platforms. The failures were fixed and their
  journeys rerun on the fixed tree:
  - BUILD-02: the SDK ended a turn the platform had finished with status `error`, so Base named
    it failed and made no version. Base now reads the session's saved reply after an error
    (`lib/base/history.ts`); new checkpoint BUILD-20, which fails with the read turned off.
  - BUILD-17: the built app's first sign-in bounced after its setup screen showed; the journey
    now retries the whole first step.
  - PROJ-01: the suite had loaded the list's earlier wording.
- Reruns: BUILD-08, BUILD-20 and PROJ-01 passed (1.5 min); BUILD-01 to BUILD-06, BUILD-19 and
  BUILD-17 passed with three real builds (23.4 min).
- `pnpm typecheck`, oxlint, `pnpm test` (152), `pnpm build`, `pnpm e2e:coverage` (13 journeys,
  69 checkpoints, 100 % of app lines) and `pnpm qa:check` passed.
- Touch test: driven live, headless Chrome, desktop and 412 px; two defects fixed (a doubled
  "No version yet" on list rows, dialog titles under the close button).
- Swept afterwards: `pnpm e2e:sweep --yes` removed 87 E2E projects with their hosting and records; a second dry run lists none.
