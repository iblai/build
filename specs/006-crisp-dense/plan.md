# Implementation Plan: Crisp and Dense

**Branch**: `006-crisp-dense` | **Date**: 2026-12-05 | **Spec**: [spec.md](./spec.md)

## Summary

Presentation only, in what Base draws; the SDK sidebar and panels keep their look; no new request.

- **Rows** (US1): `ProjectRow` becomes a dense row: a monogram tile (R1), the name, a `StatePill` (R2),
  `v<n>` and the published address, the relative time. Mine/Shared and a Search button share one
  toolbar line. Home reuses the same row for its 5 recent projects, through a list hook lifted out of
  `projects-home.tsx` (R3).
- **Space** (US2): top bar `h-14`; `PageHeader` back to a compact block (20 px title, `pt-5 pb-3`);
  page bodies `gap-4 py-4`; templates four to a row with 56 px covers; the faint glow leaves the
  layout, kept on Home and the landing page (R4).
- **System** (US3): tokens in `app/globals.css`: `base-card` radius 8 px, hairline border, no resting
  shadow; a text scale of 12/13/14/16/20 (R5).

## Technical Context

**Language/Version**: TypeScript, Next.js 16, React 19
**Primary Dependencies**: `@iblai/iblai-js` 3.1.0, Tailwind v4, shadcn/ui base-nova, Lucide; no new dependency
**Storage**: N/A
**Testing**: Vitest (monogram, colour pick, pill mapping); Playwright journey DENSE-01 to DENSE-12 on Chrome at 1440 and 412 px; spec 003's LOOK-14 and spec 005's POLISH-05 updated where this reverses them
**Target Platform**: browsers, desktop and phone
**Project Type**: web application
**Performance Goals**: no new request; Home's recent list reuses the list read Projects already makes
**Constraints**: SDK sidebar/panels untouched (FR-009); spec 004/005 gains kept (FR-010); brand palette only
**Scale/Scope**: 14 signed-in pages, the landing page

## Skills per requirement

| Requirements | Skill |
|---|---|
| FR-001–FR-003 (rows, pills) | `/iblai-vibe-component` (house components), BRAND.md |
| FR-004–FR-008 (space, system) | `/iblai-vibe-component`, BRAND.md |

## Constitution Check

| Principle | Status |
|---|---|
| I. The Platform First | pass: SDK sidebar and panels kept as shipped |
| III. Secrets on the Server | pass: no token |
| IV. Looks Like ibl.ai | pass: brand palette, Open Sans, Lucide; the direction approved in spec Clarifications |
| V. Done Means Tested | pass as planned: DENSE journey, ledger, unit tests |
| VII. QA (accessibility) | pass as planned: pills carry words, the Building dot still under reduced motion, contrast ≥ 4.5:1 on pill text |
| IX. Existing Endpoints Only | pass: Home reuses the projects read; the picture needs no request |
| X. Lovable reference only | pass |

Re-checked after Phase 1: unchanged.

## Project Structure

### Documentation (this feature)

```text
specs/006-crisp-dense/
├── spec.md  plan.md  research.md  data-model.md  quickstart.md
├── contracts/ui.md
└── checklists/requirements.md
```

### Source Code (repository root)

```text
lib/base/monogram.ts                     # initials + palette colour from a project (R1)
components/projects/state-pill.tsx       # the pill per state (R2)
components/projects/project-row.tsx      # the dense row, shared by Projects and Home
lib/base/use-project-list.ts             # the list read lifted from projects-home.tsx (R3)
components/projects/project-list.tsx     # rows, toolbar line, placeholders at row height
app/platform/[tenantKey]/projects-home.tsx
components/home/home.tsx                 # prompt, recent projects, one row of templates
components/home/template-card.tsx, template-gallery.tsx  # 56 px covers, four to a row
components/navbar/nav-bar.tsx            # h-14
components/page-header.tsx               # compact by default
app/platform/[tenantKey]/layout.tsx      # no faint glow
app/globals.css                          # radius, border, no resting shadow
e2e/journeys/dense.journey.spec.ts, look/polish journeys, e2e/coverage.json, e2e/COVERAGE.md
```

**Structure Decision**: the existing single Next.js app; no new route.

## Complexity Tracking

None.
