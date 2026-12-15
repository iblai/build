# Research: A Better-Looking Base

## R1 — Settings without the panel's own side menu
- **Decision**: Platform mounts `OrganizationTab({platformKey, tenant, setOrganizationLogoFromOutside, onTenantUpdate})`; Members' credit limits mounts `BillingTab({tenant, username, mainPlatformKey, currentUserEmail, redirectUrl})`; Base's agent keeps `AgentSkillsTab`; Audit log keeps `AnalyticsPlatformAuditLog`.
- **Rationale**: web-containers 2.1.0 exports both tabs standalone (`dist/next/index.d.ts:355`, `dist/index.d.ts:1151`); `Account` has no prop to hide its menu, so hiding it would mean restyling SDK internals.
- **Alternatives**: CSS-hiding `Account`'s menu (restyles the SDK; refused by FR-009); keeping `Account` (three navigations stay).

## R2 — People, API keys, Domains leave Settings
- **Decision**: `SECTIONS = ["platform","limits","agent","audit"]`; `/settings/people`, `/settings/api-keys`, `/settings/domains` answer `notFound()` like any unknown section. The footer's Management, API and Advanced rows open the same panels.
- **Rationale**: the maintainer chose the OS footer over Settings' copies (spec Clarifications). No redirect: the footer opens a sheet, not a page, so there is no URL to send them to.
- **Alternatives**: redirect to `/settings` (hides that the section moved).

## R3 — The top bar names the page
- **Decision**: the top bar shows, left of centre after the toggle, the platform's name and the page's title as a two-step trail (`Platform › Projects`); a project sits under Projects, its own header naming it. Titles come from one map, `lib/base/page-titles.ts`, keyed by path, the same `Pages.*`/`Nav.*` strings the headers use.
- **Rationale**: says where you are without repeating the header's description; the platform name prepares spec 004.
- **Alternatives**: moving the whole header into the bar (loses the description line the headers carry).

## R4 — Page headers
- **Decision**: `PageHeader` stops being a thin frosted strip: no band, `pt-8 pb-4`, title `text-2xl font-semibold text-gray-900`, description `text-sm text-gray-500`, the gradient tile `size-10`; aligned to the content's left edge.
- **Rationale**: defect 4; the title becomes the strongest text above the content (POLISH-05).

## R5 — A glow without rings
- **Decision**: draw the glow from two overlapping radial gradients with eased stops (8 stops along a smooth falloff) and a very low-opacity noise layer (inline SVG `feTurbulence`, 3 %) to dither the 8-bit steps; drop the `blur-2xl` on the scaled layer.
- **Rationale**: the rings are 8-bit quantisation of a two-stop gradient spread over 900 px at 35 % alpha; easing and dithering hide the steps.
- **Verify**: a horizontal pixel row through the glow in a screenshot has no plateau longer than 24 px between steps.

## R6 — Primary button
- **Decision**: a `.base-button` utility `bg-gradient-to-r from-[#2563EB] to-[#0058cc] text-white`, hover darkening to `#004499`; used by Start, New project, the not-found and refused way back, the landing's "Your projects" (outline variant in `#0058cc` there).
- **Rationale**: approved departure (spec Design Decisions); white is ≥ 5.2:1 on both ends.

## R7 — Template covers
- **Decision**: each template has a `cover` of two palette colours, from BRAND.md: sky `#00b0ef`, primary `#0058cc`, deep `#004499`, avatar `#0ea5e9`, chat `#3b82f6`, success `#10b981`, warning `#f59e0b`. Cover: an 88 px band at the card's top in `linear-gradient(135deg, a, b)`, the template's Lucide icon at 32 px in white, centred.
- **Rationale**: approved; the icons already exist, no artwork.

## R8 — Row-shaped skeletons
- **Decision**: a project skeleton is a `base-card` row with a 40 % title line (h-4) and a 60 % detail line (h-3) in `bg-gray-100`, the row's own height.

## R9 — Landing headline
- **Decision**: `text-balance` on the landing h1 and on Home's greeting.
- **Verify**: at 1440, 1024, 412 px, each line of the h1 holds ≥ 2 words (range rects per line).

## R10 — The empty avatar
- **Decision**: check at implementation what `UserProfileButton` passes the SDK; if the SDK draws initials given a name, pass it; if it draws an empty circle by itself, it goes to Follow-ups as an SDK issue, and Base does not restyle it.
