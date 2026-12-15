# Implementation Plan: A Better-Looking Base

**Branch**: `005-better-look` | **Date**: 2026-12-05 | **Spec**: [spec.md](./spec.md)

## Summary

Presentation and navigation only, in what Base draws; no endpoint, no SDK internals.

- **One way around** (US1): Settings leaves the page tabs for a sidebar fold-out (`type: "menu"`,
  like Admin) of four sections; Platform and Members' credit limits mount the SDK's standalone
  `OrganizationTab` and `BillingTab` instead of `Account`, so the panel's own side menu is gone
  without touching it (research R1). People, API keys and Domains leave Settings: the SDK footer
  already opens them (R2).
- **Finished pages** (US2): the top bar names the page (R3); `PageHeader` grows into the content
  (R4); the glow is redrawn without bands (R5); the primary button becomes `#2563EB → #0058cc`
  (R6); template cards get a gradient cover (R7); skeletons take a row's shape (R8); the landing
  headline balances its lines (R9); the avatar shows initials where the SDK allows (R10).

## Technical Context

**Language/Version**: TypeScript, Next.js 16 App Router, React 19
**Primary Dependencies**: `@iblai/iblai-js` 3.1.0 (web-containers 2.1.0), Tailwind v4, shadcn/ui base-nova, Lucide; no new dependency
**Storage**: N/A
**Testing**: Vitest (pure helpers: template covers, page titles, settings sections); Playwright checkpoints POLISH-01 to POLISH-10 on Chrome at 1440 and 412 px; spec 002's SET journeys rewritten for the fold-out
**Target Platform**: browsers, desktop and phone
**Project Type**: web application (one Next.js app)
**Performance Goals**: no new request; no layout shift from the header or covers
**Constraints**: SDK panels untouched inside (FR-009); brand palette only (FR-010); light only
**Scale/Scope**: 14 signed-in pages, the landing page, one sidebar

## Skills per requirement

| Requirements | Skill |
|---|---|
| FR-001 (navigation once) | `/iblai-vibe-admin` (sidebar sections), `/iblai-vibe-account` (`OrganizationTab`, `BillingTab`) |
| FR-002–FR-008 (look) | `/iblai-vibe-component` (house components), BRAND.md |

## Constitution Check

| Principle | Status |
|---|---|
| I. The Platform First | pass: SDK sidebar, footer and panels kept; standalone SDK tabs over custom ones |
| III. Secrets on the Server | pass: no token |
| IV. Looks Like ibl.ai | pass: brand palette and font; three departures approved in spec Design Decisions |
| V. Done Means Tested | pass as planned: POLISH journeys + rewritten SET journeys, coverage ledger |
| VII. QA (accessibility) | pass as planned: 4.5:1 contrast checked in the journey, keyboard reaches the fold-out |
| VIII. English only | pass: new strings in `messages/en.json` |
| IX. Existing Endpoints Only | pass: no new call |
| X. Lovable reference only | pass: nothing taken from it |

Re-checked after Phase 1: unchanged.

## Project Structure

### Documentation (this feature)

```text
specs/005-better-look/
├── spec.md  plan.md  research.md  data-model.md  quickstart.md
├── contracts/ui.md
└── checklists/requirements.md
```

### Source Code (repository root)

```text
components/platform/base-sidebar.tsx        # Settings fold-out; Settings row → menu
lib/base/settings-sections.ts               # four sections
lib/base/page-titles.ts                     # the top bar's page names
components/settings/settings-page.tsx       # no tabs; OrganizationTab / BillingTab / AgentSkillsTab / audit
app/platform/[tenantKey]/settings/[[...section]]/page.tsx  # old sections redirect (research R2)
components/navbar/nav-bar.tsx               # page name on the left
components/page-header.tsx                  # larger title block in the content
components/glow.tsx, app/globals.css        # banding-free glow; .base-button
components/landing/{landing,description-box}.tsx  # headline balance, button, "Your projects"
lib/base/templates.ts, components/home/template-card.tsx  # covers
components/projects/project-list.tsx        # row-shaped skeletons
e2e/journeys/{polish,settings}.journey.spec.ts, e2e/coverage.json, e2e/COVERAGE.md
```

**Structure Decision**: the existing single Next.js app; no new route.

## Complexity Tracking

None.
