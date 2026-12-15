# Feature Specification: The Platform's Logo, Top Left

**Feature Branch**: `004-platform-logo`

**Created**: 2026-12-05

**Status**: Draft

**Input**: User description: "top left logo needs to be tenant logo instead of ibl.ai logo only"

## Scope

Every signed-in page lives under one platform (`/platform/<key>/…`), yet the shell's top-left
logo is always ibl.ai's. A builder whose platform carries its own brand should see that brand
there: it is their workspace. ibl.ai's logo stays where no platform is chosen yet (the landing
page, sign-in, `/start`, the not-found page) and remains what a platform without its own logo
shows, because the platform itself answers with ibl.ai's logo in that case.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - My platform's logo in the shell (Priority: P1)

A signed-in builder opens any page of their platform and sees their platform's logo top left,
named for screen readers by the platform's name, linking to the platform's Home.

**Why this priority**: it is the whole ask; Base reads as the builder's own workspace.

**Independent Test**: sign in on a platform that has uploaded a logo, open Home and any other
page: the top-left image is that platform's logo, not ibl.ai's.

**Acceptance Scenarios**:

1. **LOGO-01** — **Given** a platform with its own logo, **When** an admin opens Home, Projects or Settings, **Then** the top-left logo is the platform's logo, its accessible name is the platform's name, and it links to the platform's Home. _[Q1/OK-1]_
2. **LOGO-02** — **Given** a platform with no logo of its own, **When** an admin opens Home, **Then** the top-left logo is the one the platform answers with (ibl.ai's), named by the platform's name.
3. **LOGO-03** — **Given** a member (not an admin) of the platform, **When** they open any signed-in page, **Then** they see the same platform logo. _[Q1/OK-2]_
4. **LOGO-04** — **Given** a wide or tall logo, **When** the page draws it, **Then** it fits the sidebar's logo slot whole, keeps its proportions, and the sidebar toggle stays on the top bar's centre line.

---

### User Story 2 - The right logo everywhere the shell shows one (Priority: P2)

The collapsed sidebar, the phone's sidebar sheet and a switch to another platform all show the
logo of the platform in the URL.

**Why this priority**: a logo that is right on one width or one platform and wrong on another
is worse than a fixed one.

**Independent Test**: open the phone width and the sheet; switch platforms; each shows the
current platform's logo.

**Acceptance Scenarios**:

1. **LOGO-05** — **Given** a phone width (412 px), **When** the builder opens the sidebar sheet, **Then** the platform's logo shows in it, fitted to the slot. _[Q1/OK-3]_
2. **LOGO-06** — **Given** a builder who belongs to two platforms, **When** they switch from one to the other, **Then** the logo changes to the new platform's without a reload by hand.
3. **LOGO-07** — **Given** the logo cannot be fetched (the network fails), **When** the page draws the shell, **Then** the platform's name shows in the logo's place, never ibl.ai's logo standing in for it.
4. **LOGO-08** — **Given** a page where no platform is chosen (the landing page, `/start`, the not-found page), **When** it opens, **Then** it shows ibl.ai's logo as today. _[Q1/OK-4]_

### Edge Cases

- A platform uploads a new logo: the next page load shows the new one; Base keeps no copy of its own.
- An SVG logo draws as well as a PNG or JPEG one.
- A very large logo file: the slot keeps its size while it loads, so nothing below it jumps.
- The platform's name is still loading: the logo is named once the name arrives; it is never named "ibl.ai" on a platform that isn't.
- The keyboard reaches the logo link and its focus ring shows.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Every signed-in page MUST show, top left, the logo the platform in the URL answers with, read from the platform on each page load; Base MUST NOT add a fallback of its own for "no logo", since the platform already supplies one.
- **FR-002**: The logo MUST be named by the platform's name for assistive technology and MUST link to the platform's Home.
- **FR-003**: The logo MUST fit the sidebar's logo slot whole at every width, keep its proportions, and keep the slot's size while it loads.
- **FR-004**: When the logo cannot be fetched, the platform's name MUST show in its place; ibl.ai's logo MUST NOT be shown as a stand-in on a platform page.
- **FR-005**: The collapsed sidebar and the phone's sidebar sheet MUST show the same platform logo.
- **FR-006**: Switching platform MUST change the logo to the new platform's.
- **FR-007**: Pages with no platform chosen MUST keep ibl.ai's logo.
- **FR-008**: The logo MUST be read through an existing platform endpoint only (constitution IX) and with no token held by Base (constitution III).

### Key Entities

- **Platform logo**: the image a platform answers with for its brand, its own upload or, without one, ibl.ai's; named by the platform's name.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: On a platform with its own logo, 100% of signed-in pages show that logo top left, at desktop and phone widths.
- **SC-002**: On a platform without one, every signed-in page shows the platform's default and no page shows a broken image.
- **SC-003**: The sidebar toggle's centre stays within 1 px of the top bar's centre with the platform's logo in place.
- **SC-004**: A replaced logo appears on the next page load, with no step by the builder in Base.

## Assumptions

- "Tenant logo instead of ibl.ai logo only" means the platform's logo replaces ibl.ai's in the signed-in shell; ibl.ai's stays only where it is the platform's own answer or no platform is chosen.
- The platform's public logo address is the source; Base uploads or edits no logo (Settings → Platform, the SDK's panel, already does).
- The landing page, sign-in and `/start` keep ibl.ai's branding: no platform is known there.
- The platform's name comes from what the shell already reads for the platform switcher.
