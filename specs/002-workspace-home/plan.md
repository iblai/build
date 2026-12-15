# Implementation Plan: The Workspace Around Projects

**Branch**: `002-workspace-home` | **Date**: 2026-12-05 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/002-workspace-home/spec.md`

## Summary

Base grows a workspace around its projects, built from the SDK's own pieces wherever they exist
and on endpoints already in production ([research.md](./research.md),
[contracts/platform-endpoints.md](./contracts/platform-endpoints.md)):

- **Home** (`/platform/<key>`): a greeting by first name, spec 001's description box, and the
  template gallery. The projects list moves to `/platform/<key>/projects` (R1).
- **Templates**: briefs Base ships in `lib/base/templates.ts`, run on Base's one starter; a
  gallery on Home and a Templates page with search and filters (R2).
- **Sidebar and Search**: the SDK `PlatformSidebar` gets Home, Projects, Templates, Connectors,
  Automations and Settings; Search is a dialog over the DM's project search (R3, R4).
- **Projects**: Mine and Shared with me, split by each project's owner (R5).
- **Onboarding**: a three-step dialog in the platform layout; the name goes to the user's
  account, role, size and done to the user's platform metadata (R6).
- **Settings, Connectors, Automations**: the SDK's Account tabs, audit log, `McpTab`,
  `AgentSkillsTab` and `AgentTasksTab`, hosted full width (R7–R9).

## Technical Context

**Language/Version**: TypeScript on React 19.2 and Next.js 16 (App Router), as spec 001

**Primary Dependencies**: `@iblai/iblai-js` ^3.1.0 (data-layer 2.1.0, web-utils 3.0.2,
web-containers 2.1.0), next-intl (one English catalog), Tailwind v4, shadcn/ui (base-nova); no new
dependency

**Storage**: none of Base's own. Templates are source files Base ships. Onboarding answers in the
user's platform metadata (`apps.base`), the name in the user's account; everything else is the
platform's (see [data-model.md](./data-model.md))

**Testing**: Vitest (`__tests__/`), Playwright journeys (`e2e/journeys/`, one checkpoint per
journey ID), `pnpm e2e:coverage`, `pnpm qa:check`, a live touch test; see
[quickstart.md](./quickstart.md)

**Target Platform**: modern browsers, base.iblai.me

**Project Type**: web application; the browser talks to the platform, no server routes

**Performance Goals**: SC-002 (search under 10 s on 100 projects): one debounced request per
pause, the latest answer only

**Constraints**: existing endpoints only (IX); SDK components as shipped (IV); English only; 412 px;
light only; no image or video generation

**Scale/Scope**: 6 user stories, 43 journeys, 18 functional requirements

## Skills per requirement

| Requirements | Skill | Note |
|---|---|---|
| FR-001 (Home) | `/iblai-vibe-user-metadata`, `/iblai-vibe-profile` | the account's name through `useUserMetadata`'s read |
| FR-002–FR-004 (templates) | none | Base's own content; starting a project is spec 001's flow |
| FR-005 (sidebar, plan and credits) | `/iblai-vibe-component`, `/iblai-vibe-credit` | `PlatformSidebar`; the navbar's `CreditBalance` already follows the SDK's visibility rule |
| FR-006, FR-007 (search, Mine/Shared) | `/iblai-vibe-project` | DM projects `?search=` |
| FR-008, FR-009 (onboarding) | `/iblai-vibe-user-metadata`, `/iblai-vibe-account` | `useUserSettings`, `useUpdateUserAccountMutation` |
| FR-010 (settings) | `/iblai-vibe-account`, `/iblai-vibe-admin`, `/iblai-vibe-analytics`, `/iblai-vibe-agent-skills` | Account tabs, audit log, `AgentSkillsTab` |
| FR-011 (Base's instructions) | `/iblai-vibe-agent-setting` | Base's prompt stays where `setup.ts` writes it; no editor offered |
| FR-012 (connectors) | `/iblai-vibe-agent` (MCP tab) | `McpTab` on Base's agent |
| FR-013 (automations) | `/iblai-vibe-agent` (Tasks tab) | `AgentTasksTab` per agent |
| FR-014–FR-018 | `/iblai-vibe-ops-test` | |

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

Post-design check (2026-12-05):

| Principle | Design | Status |
|---|---|---|
| I. The Platform First | onboarding answers in per-user metadata, the name in the account; nothing in localStorage | pass |
| II. One Architecture | every page under `/platform/<key>`; `main` refused as before | pass |
| III. Secrets on the Server | no token; API keys are created and shown by the SDK's tab, once | pass |
| IV. Looks Like ibl.ai | SDK sidebar, Account tabs, audit log, MCP, skills and tasks tabs as shipped, full width; gallery and onboarding in shadcn/ui; no new colour | pass, one entry below |
| V. Done Means Tested | journeys per ID; quickstart gates | pass as planned |
| VI–VII. QA | page titles, 412 px, named failures with retry | pass as planned |
| VIII. English Only | every string in `messages/en.json` | pass as planned |
| IX. Existing Endpoints Only | contracts/platform-endpoints.md; gaps under Waiting on the Platform | pass |
| X. Lovable Reference Only | features only; Base's own names, copy and briefs | pass |

## Complexity Tracking

| Violation | Why needed | Simpler alternative rejected because |
|---|---|---|
| Onboarding is a shadcn dialog, not the SDK `UserOnboardingWizard` (IV: SDK first) | Base asks three fixed questions on every platform | the SDK wizard renders the form a platform configures under `USER_ONBOARDING_FORM_SLUG`; Base would have to write that form into each platform's metadata, a second writer of a key Base does not own |

## Project Structure

### Documentation (this feature)

```text
specs/002-workspace-home/
├── plan.md  research.md  data-model.md  quickstart.md
├── contracts/platform-endpoints.md
└── tasks.md   # /speckit-tasks
```

### Source Code (repository root)

```text
app/platform/[tenantKey]/
├── page.tsx                      # Home (HOME-*, TPL-01, ONB-04, ONB-08)
├── projects/page.tsx             # Projects, Mine / Shared with me (FIND-02, FIND-03)
├── templates/page.tsx            # Templates (TPL-02, TPL-06)
├── connectors/page.tsx           # McpTab on Base's agent (CONN-*)
├── automations/page.tsx          # agent picker + AgentTasksTab (AUTO-*)
└── settings/[[...section]]/page.tsx  # Settings sections (SET-*)
components/
├── home/{home.tsx, template-gallery.tsx, template-card.tsx}
├── projects/search-dialog.tsx    # FIND-01, FIND-04
├── onboarding/onboarding-dialog.tsx  # ONB-*
├── settings/settings-nav.tsx
└── platform/base-sidebar.tsx     # NAV-*
lib/base/
├── templates.ts                  # the curated briefs, search and filter (pure)
├── search.ts                     # project search, latest answer wins
├── onboarding.ts                 # the answers' shape and validation (pure)
└── start-project.ts              # spec 001's start flow, shared by Home and templates
```

**Structure Decision**: one Next.js app as in spec 001. The start flow now in
`projects-home.tsx` moves to `lib/base/start-project.ts` (a hook) so Home, the Templates page and
the gallery start projects the same way (HOME-03, TPL-03).
