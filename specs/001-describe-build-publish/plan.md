# Implementation Plan: Describe, Build, Publish

**Branch**: `001-describe-build-publish` | **Date**: 2026-12-02 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/001-describe-build-publish/spec.md`

**Note**: This template is filled in by the `/speckit-plan` command; its definition describes the execution workflow.

## Summary

Base becomes a multi-org ibl.ai app where an admin of a platform describes an app and Base's
agent builds it on that platform. Everything runs on existing production endpoints
([research.md](./research.md), [contracts/platform-endpoints.md](./contracts/platform-endpoints.md)):

- **Base on a platform**: the first build there creates Base's agent, an agent with a machine
  that has no network and no credential, and proves the machine runs a command (R-B0, R-B1).
- **A project**: a shared platform Project indexes it; one chat session holds its requests; the
  owner's per-user metadata holds its details and versions (R-D1–D3).
- **A request**: the SDK `<Chat>` sends it. The agent restores the app from Base's starter
  upload, changes files with `write_file`/`edit_file`, and shares a zip of the version
  ([contracts/builder-agent.md](./contracts/builder-agent.md)).
- **A version**: Base reads the shared zip and deploys it, under the admin's own session, to the
  project's preview hosting project. The preview frames the result, a few minutes later (R-C1,
  R-C5).
- **Publish**: deploys the chosen version to a second hosting project at the address the builder
  picks; taking it down deletes that project (R-C3, R-C4).

## Technical Context

**Language/Version**: TypeScript on React 19.2 and Next.js 16.4 (App Router), as the vibe-starter
ships them

**Primary Dependencies**: `@iblai/iblai-js` ^3.1.0 (data-layer 2.1.0, web-utils 3.0.2,
web-containers 2.1.0), next-intl 4.13 (one English catalog), Tailwind v4, shadcn/ui (base-nova);
no new dependency (zipping the starter at build time uses Node's own deflate, so a build machine
needs no `zip`; base64 encoding is the browser's own)

**Storage**: none of Base's own. Platform Projects (index), per-user platform metadata (details,
versions), organization metadata `apps.base` (Base's agent), chat sessions (requests), artifacts
(version archives), hosting projects (preview and published apps); see
[data-model.md](./data-model.md)

**Testing**: Vitest 4 (`__tests__/`, ≥ 95 % lines on changed files), Playwright 1.64 journey
files (`e2e/journeys/`, one test per spec journey ID) as the written steps of a Claude-driven
Chrome pass through `claude --chrome`, never run (constitution 2.0.0, V), `pnpm e2e:coverage`
(≥ 95 %, ≥ 6 checkpoints per 1,000 app lines) and `pnpm qa:check`; see
[quickstart.md](./quickstart.md)

**Target Platform**: modern browsers; Base deployed to base.iblai.me with `/iblai-vibe-ops-deploy`

**Project Type**: web application; the browser talks to the platform, and Base has no server
routes of its own

**Performance Goals**: SC-001 (first version ≤ 10 min), SC-002 (a new version in the preview
≤ 5 min after the agent finishes), SC-003 (live ≤ 5 min after Publish), each 9 times in 10;
deploy times are unmeasured, so Base records `ready_at - created_at` for every deploy (R-C6)

**Constraints**: existing production endpoints only; no `IBLAI_API_KEY` anywhere in Base or in
the apps it builds; English only; 412 px; a request stops at 15 min of agent time; a version
archive ≤ 5 MiB; a session's kept files ≤ 8 MiB; the agent's machine cannot install or build; the
starter reaches the agent as one `text/plain` upload (R-B8)

**Scale/Scope**: builders are a platform's admins; tens of projects per platform; 5 user
stories, 46 journeys, 31 functional requirements

## Skills per requirement

Every requirement names the ibl.ai skill that builds it, or why none does (Development Workflow).

| Requirements | Skill | Note |
|---|---|---|
| FR-022, FR-023 (multi-org, the platform in the URL, admins only) | `/iblai-vibe-auth` ("Going multi-org"), `/iblai-vibe-admin` | |
| FR-024 (the landing page, a description through sign-in) | `/iblai-vibe-auth` | the draft's carrier is Base's own (R-A3) |
| FR-025 (a platform of one's own) | none | no skill documents the free-plan checkout redirect; built on the DM route (R-A5) |
| FR-010, FR-029 (Base's agent, its machine, its reach) | `/iblai-vibe-agent-create`, `/iblai-vibe-agent-setting`, `/iblai-vibe-agent-access`, `/iblai-vibe-agent-sandbox`, `/iblai-vibe-agent-virtual-machine`, `/iblai-vibe-agent-skills`, `/iblai-vibe-org-metadata` | |
| FR-001, FR-002, FR-007, FR-030, FR-031 (projects, requests, stopping) | `/iblai-vibe-agent-chat`, `/iblai-api-agent-session`, `/iblai-vibe-project` | |
| FR-003, FR-011 (the balance, credits refused) | `/iblai-vibe-credit`, `/iblai-vibe-credit-exhaustion` | |
| FR-004–FR-006 (versions, archives, preview deploys) | `/iblai-api-hosting`, `/iblai-api-agent-history` | reading a shared archive has no skill; built on the DM's artifact route (R-C5) |
| FR-012 (built apps on the starter, with no token) | `/iblai-vibe-ops-init` (the starter), `/iblai-vibe-auth` | |
| FR-013–FR-015 (the preview pane) | none | no SDK component frames a hosted app; a frame and a shadcn/ui toolbar |
| FR-016–FR-020 (publish, take down) | `/iblai-api-hosting`, `/iblai-vibe-ops-deploy` | |
| FR-021, FR-026 (the projects list, its records) | `/iblai-vibe-project`, `/iblai-vibe-user-metadata` | |
| FR-008, FR-009, FR-027 (leaving, validation, errors) | none | the browser's own behaviour and Base's wording |
| FR-028 (412 px, keyboard, page titles) | `/iblai-vibe-component`, `/iblai-vibe-ops-test` | |

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

Post-design check (2026-12-02):

| Principle | Design | Status |
|---|---|---|
| I. The Platform First | every record on the platform (data-model.md); the SDK for sign-in, chat, platforms, credits; storage as 1.1.1 allows (below) | pass |
| II. One Architecture | "Going multi-org" first; members only; `main` never offered or built on | pass |
| III. Secrets on the Server | Base reads no `IBLAI_API_KEY` and drops the starter's two server routes; the agent holds no credential; built apps hold none (session-only starter) | pass |
| IV. Looks Like ibl.ai | the SDK shell, `<Chat>`, `Spinner`, `CreditBalance`; the preview pane is a frame plus a shadcn/ui toolbar inside `SidebarInset`, with no new colour, font or size | pass |
| V. Done Means Tested | the gates in quickstart.md; the ledger's title pattern widened to hyphenated IDs | pass as planned |
| VI–VII. QA | 46 journeys, each titled once under `e2e/`; `pnpm qa:check` | pass as planned |
| VIII. English Only | `messages/es.json`, `fr.json`, `zh.json` and the language cookie removed; the SDK pinned to English | pass as planned |
| IX. Existing Endpoints Only | an existing endpoint behind every requirement (contracts/platform-endpoints.md); 12 gaps under Waiting on the Platform | pass |
| X. Lovable Reference Only | the inventory decided scope only; no Lovable code, copy, design or names | pass |

Storage under I as amended in 1.1.1 (finding D2): a signed-out description waits in
`sessionStorage` (R-A3); a project's chat opens by seeding the SDK's session cache with
`useCachedSessionId` under `sessionCacheKey(tenantKey, agentId)`, with `?session=` in the URL so
the SDK does not reopen the user's latest session instead (R-D3). `<Chat>` takes no session id
(web-containers 2.1.0 `ChatProps`), and its reopen fetches the latest session of the user and the
agent across all projects (`use-reopen-last-conversation.js:44`).

Gate conflict resolved here: the starter's `e2e/coverage.mjs` counts only `A1`-style titles while
`pnpm qa:check` counts only hyphenated IDs (`BUILD-01 · …`). The ledger's pattern is widened to
accept both, with a unit test. The upstream fix in iblai/base is the maintainer's call (memory
`base/1796162573-journey-id-gates`).

## Project Structure

### Documentation (this feature)

```text
specs/001-describe-build-publish/
├── plan.md              # This file (/speckit-plan command output)
├── research.md          # Phase 0 output (/speckit-plan command)
├── data-model.md        # Phase 1 output (/speckit-plan command)
├── quickstart.md        # Phase 1 output (/speckit-plan command)
├── contracts/           # Phase 1 output (/speckit-plan command)
│   ├── platform-endpoints.md
│   └── builder-agent.md
└── tasks.md             # Phase 2 output (/speckit-tasks command - NOT created by /speckit-plan)
```

### Source Code (repository root)

```text
app/
├── page.tsx                          # public landing and the description box (START-01, START-02)
├── start/page.tsx                    # after sign-in: choose a platform, or create one (START-02…04)
├── sso-login-complete/page.tsx       # + onLoginSuccess and the landing guard (going multi-org)
└── platform/[tenantKey]/
    ├── layout.tsx                    # the SDK shell; the starter's (app) layout, moved
    ├── page.tsx                      # the projects list and the description box (PROJ-*)
    ├── projects/[projectId]/page.tsx # chat beside preview, versions, publish (BUILD-*, PREV-*, PUB-*)
    └── profile/ account/ notifications/ admin/   # the starter's pages, moved under the platform
components/
├── landing/description-box.tsx
├── projects/project-list.tsx
└── project/                          # chat-pane, preview-pane, preview-toolbar, version-list,
                                      # publish-dialog, take-down-dialog
lib/base/
├── setup.ts       # Base on a platform: agent, settings, skill, machine probe (R-B0, R-B1)
├── projects.ts    # project index and detail (data-model.md)
├── versions.ts    # version keys; files changed from the stream (R-B4)
├── request.ts     # the 15-minute stop, stopping state, the leave guard (R-B5)
├── hosting.ts     # deploy, poll to done, take down (R-C1…C4)
├── artifacts.ts   # read a version's archive (R-C5)
├── draft.ts       # the signed-out description in sessionStorage (R-A3)
└── prompts.ts     # the agent's instructions (contracts/builder-agent.md)
starter/                  # Base's session-only copy of the vibe-starter, for the apps it builds (R-B2)
scripts/pack-starter.mjs  # zips starter/ into public/base-starter.zip before `next build`
messages/en.json          # the only catalog
e2e/journeys/             # start, build, preview, publish, projects
e2e/coverage.mjs          # title pattern widened
__tests__/                # unit tests for lib/base/* and the ledger change
```

Removed from the starter: `app/(app)/page.tsx` (its single-agent chat), `app/(app)/agents/`,
`app/setup/`, `components/setup/`, `app/api/admin/**`, `lib/iblai/admin-client.ts`, and
`messages/es.json`, `fr.json`, `zh.json`. `lib/iblai/metadata.ts` reads another admin's metadata
through the session.

**Structure Decision**: one Next.js app, the starter's layout kept and moved under
`/platform/[tenantKey]`, with Base's own logic in `lib/base/` and the built apps' starter in
`starter/`.

## Risks

1. **Production may not run agents' machines** (R-B0). Task 1 is the probe; if it fails, the
   feature waits on the platform.
2. **The agent writes code it cannot build** (R-B3). The hosting build is the first check, and
   "Fix it" (BUILD-09) closes the loop with the build's own lines.
3. **`starter/` drifts from iblai/base's starter.** It is copied from base@1f340106. The upstream
   gaps it works around (a session-only first-run, the `?session=` restore that seeds the wrong
   cache key) are reported to the maintainer.
4. **Limits a large app reaches**: the 5 MiB archive and the 8 MiB of kept files per session.
   Both fail loudly and are listed under Waiting.
5. **`binary_content` is marked for removal in the DM.** Base then needs `binary_url`, which
   needs the media bucket's CORS (unknown), and fails loudly if neither works.
6. **Every journey that builds or publishes takes minutes and spends credits** on the throwaway
   platform. The suite runs before a release, as the constitution requires, not on every change.

## Complexity Tracking

> **Fill ONLY if Constitution Check has violations that must be justified**

None: the check above has no violation.
