# Data Model: A Better-Looking Base

No stored data. Two in-code shapes:

## TemplateCover
- `Template.cover: [from: string, to: string]` — two hex colours, each one of BRAND.md's palette (R7); required on every template.

## Settings section
- `SECTIONS`: `"platform" | "limits" | "agent" | "audit"`, in that order; the first is the default (`/settings`).

## Page title
- `pageTitle(pathname): string | null` — the `Nav` message key naming a signed-in path; a project is under `projects` (its header names it); `null` for an unknown path.
