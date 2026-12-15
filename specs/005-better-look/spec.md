# Feature Specification: A Better-Looking Base

**Feature Branch**: `005-better-look`

**Created**: 2026-12-05

**Status**: Draft

**Input**: User description: "UI too ugly . make it look better"

## Scope

Spec 003 added polish on top of the existing screens; the maintainer still finds them ugly.
This feature fixes what a look at Home, Projects, Templates, Settings and the landing page at
1440 × 900 shows is wrong, rather than adding more effects. What was seen (2026-12-05):

1. **The sidebar is two menus stacked**: Base's rows, then a second list (Notifications, Invites,
   Management, API, Secrets, Advanced, Support) that repeats what Settings already holds.
2. **Settings has three navigations at once**: the sidebar, Base's section tabs, and the
   platform panel's own side menu, which lists the same sections again.
3. **The top bar is empty**: a lone toggle on the left, the mode switch and an empty grey avatar
   circle on the right; nothing says where you are.
4. **Page headers are small and cramped**: a 16 px title and 12 px line squeezed into a thin
   strip, weaker than the content below it.
5. **The glow shows rings**: the gradient behind the prompt bands into visible circles.
6. **Weak buttons**: the Start button fades to a washed-out pale blue; the landing page's
   "Your projects" is grey text on white, barely a button.
7. **Template cards are flat and alike**: one pale tile and two lines each, nine cards that
   read as the same card.
8. **Loading lists are big grey slabs**: skeleton rows taller and heavier than the rows they
   stand for.
9. **The landing headline breaks badly**: "it." alone on its second line.

## Clarifications

### Session 2026-12-05

- Q: The SDK sidebar's footer list repeats Settings; what goes? → A: Keep the footer as the OS has it; remove from Settings the sections it already covers: People (Management), API keys (API) and Domains (Advanced).
- Q: Settings shows three navigations; which stays? → A: The sidebar only: Settings becomes a fold-out like Admin (Platform, Members' credit limits, Base's agent, Audit log), and the page shows the section alone. The platform panel's own side menu is hidden only if the SDK offers a way; if it doesn't, the maintainer is told before going further.
- Q: How does each template stand apart? → A: A cover band per template in its own gradient from the ibl.ai palette, with a large icon; the extra colours are an approved departure (Design Decisions).
- Q: BRAND.md's button ends in a pale blue white text cannot be read on; what does Base's primary button use? → A: `#2563EB → #0058cc`, in Base only.

## Design Decisions

| Departure from the ibl.ai look | Approved |
|---|---|
| Template covers in gradients beyond the brand blue, drawn from the ibl.ai palette | 2026-12-05 |
| Settings as a sidebar fold-out instead of a page with tabs | 2026-12-05 |
| Base's primary button `#2563EB → #0058cc` instead of BRAND.md's `#2563EB → #93C5FD`, for contrast; the starter keeps BRAND.md's | 2026-12-05 |

## User Scenarios & Testing *(mandatory)*

### User Story 1 - One clear way around (Priority: P1)

A builder finds every page from one sidebar and, inside Settings, one list of sections; nothing
is listed twice.

**Why this priority**: duplicated navigation is the largest source of clutter on every page.

**Independent Test**: open Home and Settings at 1440 px; count the navigation lists and the
rows that appear twice.

**Acceptance Scenarios**:

1. **POLISH-01** — **Given** any signed-in page, **When** it opens, **Then** the sidebar holds New project, Base's rows and, for an admin in Admin mode, Admin; the footer stays as the OS has it, and Settings lists no section the footer already opens (People, API keys, Domains). _[Q1/OK-1]_
2. **POLISH-02** — **Given** Settings, **When** a section opens, **Then** its sections are listed once, as a fold-out under Settings in the sidebar, and the page shows the open section alone with no tabs or side menu of its own.
3. **POLISH-03** — **Given** a phone (412 px), **When** the sidebar sheet opens, **Then** it shows the same rows, none twice. _[Q1/OK-2]_

---

### User Story 2 - Pages that look finished (Priority: P1)

Every page has a header with presence, a top bar that says where you are, solid buttons and
smooth backgrounds.

**Why this priority**: it is the ask.

**Independent Test**: screenshot each signed-in page and the landing page; check each defect
in Scope is gone.

**Acceptance Scenarios**:

1. **POLISH-04** — **Given** any signed-in page, **When** it opens, **Then** the top bar names the page (or the project) on the left, and the account shows the person's picture or initials, never an empty circle. _[Q1/OK-3]_
2. **POLISH-05** — **Given** any page header, **When** it draws, **Then** its title is the largest text above the content (at least 20 px at desktop) with its description beneath, given room above and below.
3. **POLISH-06** — **Given** Home or the landing page, **When** the glow draws, **Then** it shows no visible bands or rings.
4. **POLISH-07** — **Given** the primary button anywhere, **When** it draws, **Then** its text meets 4.5:1 contrast across its whole background; the landing page's "Your projects" reads as a button.
5. **POLISH-08** — **Given** the Templates page or Home, **When** the cards draw, **Then** each template is told apart at a glance by a cover band in its own gradient with a large icon. _[Q1/OK-4]_
6. **POLISH-09** — **Given** a list that is loading, **When** its placeholders show, **Then** each matches the height and layout of a real row (a title line and a detail line), lighter than the rows they stand for.
7. **POLISH-10** — **Given** the landing page at 1440, 1024 and 412 px, **When** the headline draws, **Then** no line holds a single word. _[Q1/OK-5]_

### Edge Cases

- A person with no picture and no name: initials from the username.
- A project name longer than the top bar: cut with an ellipsis, the whole name on hover.
- Reduced motion: nothing here adds motion beyond spec 003's.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Navigation MUST appear once: no page lists a destination in two menus at the same time; the SDK sidebar's footer stays, and Settings drops what it covers.
- **FR-002**: The top bar MUST name the current page or project and show the person's picture or initials.
- **FR-003**: Page headers MUST make the title the dominant text above the content, consistently on every signed-in page.
- **FR-004**: Backgrounds and gradients MUST draw smoothly, with no visible banding.
- **FR-005**: Every button's text MUST meet 4.5:1 contrast against all of its background.
- **FR-006**: Each template MUST be distinguishable at a glance from the others.
- **FR-007**: Loading placeholders MUST match the shape and size of what they stand for.
- **FR-008**: Headlines MUST not leave a single word on a line at 1440, 1024 or 412 px.
- **FR-009**: The SDK's panels stay as shipped inside (spec 003's rule); only what Base draws around them changes.
- **FR-010**: Every visual choice MUST come from ibl.ai's brand (constitution IV, X); departures from the design language are listed in this spec and approved.

### Follow-ups Outside This Feature

- **The empty avatar** — the SDK's `UserProfileDropdown` (web-containers 2.1.0, `components/user-profile-dropdown/index.js:140`) takes its initials only from the stored `user_metadata`, which this sign-in never sends (`SsoLogin` stores every key it gets; the session holds `userData` but no `user_metadata`). Base shows the SDK's circle unchanged; the SDK should fall back to `userData`'s name, or the sign-in should send `user_metadata`. POLISH-04's avatar half waits on it. Seen again on SDK 3.6.0: the circle fills once the person has opened Profile, whose page completes the stored `user_metadata` from the platform; Base does not fill it itself, since a partial copy would blank the Profile editor's other fields. _[Q1/POLISH-1]_
- **The open sidebar row is marked by colour alone** — the SDK's `PlatformSidebar` menu rows are buttons tinted `#eef6fc` when open, with no `aria-current`, so a screen reader is not told which page is open (Base's own rows and the Settings fold-out alike). SDK.
- **Members' credit limits on a platform without a credit account** — the SDK's `BillingTab` logs 400 "No credit account supported for this platform." twice on load; the panel still draws. Platform/SDK.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Zero destinations listed twice on any signed-in page at 1440 px and 412 px.
- **SC-002**: All nine defects listed in Scope are gone, checked page by page against new screenshots.
- **SC-003**: 100% of buttons meet 4.5:1 text contrast.
- **SC-004**: The maintainer judges the before/after screenshots of Home, Projects, Templates, Settings and the landing page as better.

## Assumptions

- Light only, as in spec 002.
- The fixes are to what Base draws; the SDK's components are not restyled inside.
- Spec 003's glow, gradient composer, lift and entrance motion stay, refined rather than removed.
