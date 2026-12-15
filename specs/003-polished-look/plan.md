# Implementation Plan: A Polished Look, and Motion Instead of Loading Text

**Branch**: `003-polished-look` | **Date**: 2026-12-05 | **Spec**: [spec.md](./spec.md)

## Summary

Presentation only, in Base's own components; no endpoint, no SDK internals.

- **Waits** (US1): one `Busy` mark (the OS spinner, `Loader2` in `#2563EB`, as `loading-screen.tsx`)
  with its words in a hidden live region; a `Skeleton` shimmer; a `pending` state on buttons that
  keeps the label and adds the mark. Every loading string in `messages/en.json` stays, read only by
  screen readers (spec assumption).
- **First screen** (US2): a `Glow` layer from the brand gradient behind Home's and the landing
  page's prompt; the description box's focus border in the gradient; the Start button the brand
  gradient button (BRAND.md).
- **One look** (US3): shared utilities in `app/globals.css`: `base-card` (radius `xl`, border, soft
  shadow, hover and focus lift), `base-rise` (200 ms fade and rise), each under
  `prefers-reduced-motion: no-preference` only.

## Technical Context

TypeScript, Next.js 16, Tailwind v4, shadcn/ui, Lucide; no new dependency. Testing: Vitest for the
pure parts, Playwright checkpoints LOOK-01 to LOOK-12 (reduced motion through
`page.emulateMedia`), axe at desktop and 412 px.

## Skills per requirement

| Requirements | Skill |
|---|---|
| FR-001–FR-004 (waits) | `/iblai-vibe-component` (house loading screen) |
| FR-005–FR-009 (look) | `/iblai-vibe-component`, BRAND.md |

## Constitution Check

| Principle | Status |
|---|---|
| IV. Looks Like ibl.ai | pass: brand colours, font and icons only; departures approved in spec Design Decisions; SDK panels untouched |
| VII. QA (accessibility, every wait named) | pass as planned: hidden live regions, reduced motion |
| VIII. English only | pass: no new visible strings |
| X. Lovable reference only | pass: feeling only, nothing of its identity |

## Source

```text
components/busy.tsx            # Busy mark + hidden announcement; ButtonBusy
components/ui/skeleton.tsx     # shadcn skeleton
components/glow.tsx            # the brand-gradient glow layer
app/globals.css                # base-card, base-rise, reduced motion
```
