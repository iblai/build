# Feature Specification: A Polished Look, and Motion Instead of Loading Text

**Feature Branch**: `003-polished-look`

**Created**: 2026-12-05

**Status**: Draft

**Input**: User description: "make the UI to look like lovable but also stay ibl.ai. make it look super cool . all loading texts need to become loading animation"; then: "make all the pages look like lovable but stay ibl.ai in spirit, not just home page"

## Scope and the constitution

The maintainer wants Base to have the polish and energy of the best AI app builders, of which
Lovable is the reference they named, while it stays recognisably ibl.ai. Constitution X allows
Lovable only as a reference: what it shows its users informs the feeling Base aims for (a
generous, centred prompt; a confident first screen; motion that says work is happening), but no
colour, gradient, typeface, illustration, layout, copy or asset is taken from it. Every visual
choice here is made from ibl.ai's own brand (constitution IV, BRAND.md): its blue, its
cyan-to-blue gradient, Open Sans and its icon set.

Because this goes beyond "UI recedes", the departures from the current ibl.ai look are listed
under Design Decisions, each approved by the maintainer (CLAUDE.md: diverging from the design
language is a question, never a default).

## Clarifications

### Session 2026-12-05

- Q: Which departures from the ibl.ai look are approved? → A: All in the Design Decisions table: the glow behind the prompt, the gradient composer, the hover lift, entrance motion, and skeletons (the direct ask).
- Q: Do waits that carry information keep a short visible label? → A: No: every wait is an animation only, everywhere; what it is goes to screen readers alone.
- Q: Where does the new look apply? → A: Every page Base has, not only Home. Base's own screens take it whole; on a page that hosts an SDK panel (Settings' sections, Connectors, Automations, Profile, Account, Notifications, the admin pages, the chat on a project), the page around the panel takes it (header, background, motion, waits) and the panel inside keeps the SDK's look (maintainer, 2026-12-05: "around the panels").

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Waiting shows motion, never words (Priority: P1)

Wherever Base used to say "Loading…", "Starting…", "Saving…" or "Taking down…", it shows an
animation instead: the ibl.ai spinner, a shimmer standing in for the content that is coming, or a
progress mark on the button that was pressed. A screen-reader user still hears what is happening.

**Why this priority**: it is the one concrete ask, it touches every screen, and it is the fastest
way to make Base feel finished.

**Independent Test**: throttle the network, walk every Base screen and every action that waits,
and find no loading sentence on screen; with a screen reader, each wait is announced.

**Acceptance Scenarios**:

1. **LOOK-01** — **Given** any Base screen whose content is still loading (a list, the profile, notifications, account, the projects page, Home's greeting), **When** it waits, **Then** a skeleton shaped like the coming content, or the ibl.ai spinner alone, shows instead of words.
2. **LOOK-02** — **Given** a button whose action waits (Start building, a template, Continue in onboarding, Save, Take down, Show more), **When** it is pressed, **Then** the button keeps its own label, shows a spinner inside it and is disabled until the action ends.
3. **LOOK-03** — **Given** any wait, **When** a screen reader is on, **Then** it announces what is happening ("Starting your project", "Saving") through a hidden live region, once.
4. **LOOK-04** — **Given** a wait that carries information (Base setting itself up on a platform, checking its machine, preparing version 3, stopping the agent), **When** it shows, **Then** it is an animation with no visible words, and a screen reader hears which wait it is.
5. **LOOK-05** — **Given** a user who asked their system for reduced motion, **When** anything waits, **Then** the animation is still (a static mark or a slow fade), never spinning.

---

### User Story 2 - A first screen worth arriving at (Priority: P2)

The landing page and Home open on a large, centred prompt that feels like the start of something:
a soft glow in ibl.ai's gradient behind it, a generous composer with rounded corners and a clear
primary action, a greeting that fades in, and template cards that lift slightly under the pointer.

**Why this priority**: it is where every builder starts, and the asked-for "super cool" is judged
there first.

**Independent Test**: open the landing page and Home at desktop and 412 px, and compare them with
the approved design decisions below.

**Acceptance Scenarios**:

1. **LOOK-06** — **Given** the landing page or Home, **When** it loads, **Then** the prompt sits centred in the first screen, behind it a soft glow made from ibl.ai's gradient, and the greeting fades in once. _[Q1/OK-1]_
2. **LOOK-07** — **Given** the composer, **When** it is focused, **Then** its border takes ibl.ai's gradient and its Start button is the brand gradient button.
3. **LOOK-08** — **Given** a template card or a project row, **When** the pointer rests on it or it takes keyboard focus, **Then** it lifts slightly with a soft shadow, the same for pointer and keyboard.
4. **LOOK-09** — **Given** a 412 px phone, **When** these screens load, **Then** the glow and composer fit without sideways scrolling and every control stays reachable by touch. _[Q1/OK-5]_
5. **LOOK-18** — **Given** a project row, a search result, a template card or a platform on `/start`, **When** it takes keyboard focus, **Then** a ring in the brand's blue, 3:1 or more against what it sits on, shows around it; a tint or a lift alone never marks it. _[Q1/LOOK-1]_

---

### User Story 3 - One look across Base's own screens (Priority: P3)

Projects, Templates, a project's page, onboarding and Search share the new look: one card style,
one radius, one shadow, one motion speed, page headers with the brand icon tile, and empty states
with a gradient icon.

**Why this priority**: consistency is what makes the first screen's polish feel deliberate.

**Independent Test**: walk Base's own screens and measure that cards, radii, shadows and header
edges are the same everywhere.

**Acceptance Scenarios**:

1. **LOOK-10** — **Given** any of Base's own screens, **When** it loads, **Then** its cards share one radius, border and shadow, and its header starts on the top bar's first control's line (spec 001 PROJ-14).
2. **LOOK-11** — **Given** the onboarding dialog and Search, **When** they open, **Then** they fade and rise in, and close the same way.
3. **LOOK-12** — **Given** an empty state, **When** it shows, **Then** it carries an icon tile in ibl.ai's gradient, a title and one action. _[Q1/LOOK-3]_

---

### User Story 4 - Every page, not only Home (Priority: P2)

Every signed-in page opens the same way: a header with a gradient icon tile, its title and one
line saying what the page is for; a faint glow at the top of the page; the content rising in; and
while anything loads, motion instead of words. A project's page shares it in its own parts: the
toolbar above the preview, the preview's frame, the versions list and the publish bar. The sign-in
return, `/start`, the not-found page and the refused-platform page match the landing page.

**Why this priority**: the maintainer asked for every page; a polished Home beside plain pages
reads as unfinished.

**Independent Test**: walk every route Base has at desktop and 412 px; each has the header, the
glow, the rise-in and no loading words, and every SDK panel is unchanged inside.

**Acceptance Scenarios**:

1. **LOOK-13** — **Given** any signed-in page, **When** it opens, **Then** its header shows a gradient icon tile, the page's title and one line of what it is for, starting on the top bar's first control's line. _[Q1/OK-2, Q2/OK-1]_
2. **LOOK-14** — **Given** any signed-in page, **When** it opens, **Then** a faint glow from ibl.ai's gradient sits at its top and its content rises in once. _Reversed by spec 006 (DENSE-09): the glow is Home's and the landing page's alone._
3. **LOOK-15** — **Given** a page hosting an SDK panel, **When** it opens, **Then** the panel is full width under the header with no card around it, and nothing inside it is restyled by Base. _[Q1/OK-3]_
4. **LOOK-16** — **Given** a project's page, **When** it opens, **Then** the preview toolbar, the preview's frame, the versions list and the publish bar use Base's card, radius and motion, and the chat keeps the SDK's look.
5. **LOOK-17** — **Given** `/start`, the sign-in return, the not-found page or the refused-platform page, **When** it opens, **Then** it has the landing page's glow and type, and any wait is the spinner alone. _[Q1/OK-4]_
6. **LOOK-19** — **Given** a project's page, **When** it opens at 1440 px, **Then** the chat's status line and its boxes start on the title's line, the preview's rows start on one line of their own, and they end where the top bar's last control ends; at 412 px every row of the Preview starts and ends on the title's lines. _[Q1/LOOK-2]_
7. **LOOK-20** — **Given** a project's address that shows no project (it isn't on this platform, or a member opened it), **When** it opens, **Then** the tab is titled for what it shows ("Project not found · Base", "Project · Base"), never "Base" alone. _[Q1/LOOK-4]_
8. **LOOK-21** — **Given** Settings' Audit log, **When** it opens at 1440 px or at 412 px, **Then** the SDK panel's boxes (its filters, its table) start on the page header's line, as the other sections' content does; nothing inside the panel is restyled. _[Q2/LOOK-1]_

### Edge Cases

- A wait shorter than a quarter of a second shows nothing, so fast screens do not flicker.
- A wait that ends in failure replaces the animation with the named failure and its retry (spec 002 FR-016), never an animation that keeps going.
- The chat and every SDK panel keep their own loading states (scope clarification).
- Text sizes, contrast and focus rings keep their accessibility (SC-003).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: No Base-owned string that only says something is loading MAY appear on screen; each becomes a skeleton, the ibl.ai spinner, or a spinner inside the pressed button.
- **FR-002**: Every wait MUST be announced once to assistive technology in Base's words.
- **FR-003**: Waits that carry information MUST show as an animation with no visible words; which wait it is MUST reach assistive technology.
- **FR-004**: All motion MUST respect the user's reduced-motion preference.
- **FR-005**: The landing page and Home MUST open on a centred prompt with a glow from ibl.ai's gradient, a focused-gradient composer and the brand gradient Start button.
- **FR-006**: Base's own cards, dialogs, headers and empty states MUST share one radius, border, shadow and motion speed.
- **FR-007**: Every colour, gradient, typeface and icon MUST come from ibl.ai's brand; nothing of Lovable's colours, gradients, typefaces, illustrations, layouts, copy or assets is used (constitution X).
- **FR-008**: SDK components keep their look; only the page around them changes (constitution IV).
- **FR-010**: Every page Base has MUST carry the new look: Base's own screens whole, pages hosting an SDK panel in their header, background, motion and waits.
- **FR-011**: Every signed-in page's header MUST carry a gradient icon tile, a title and one line of purpose.
- **FR-009**: The look stays light; no dark mode (spec 002).

### Design Decisions (approved by the maintainer, 2026-12-05)

| Decision | The ibl.ai look today | What changes | Cost |
|---|---|---|---|
| Glow behind the prompt | flat `#fafbfc` page | a blurred radial glow from `#00b0ef` to `#0058cc` at low opacity behind Home's and the landing page's prompt | one decorative layer; must stay subtle at 412 px |
| Composer focus | blue ring | gradient border on focus | a wrapper around Base's own textarea, not the SDK's |
| Hover lift | background tint | 2 px rise and a soft shadow on cards and rows | motion on every list |
| Entrance motion | none | the greeting, dialogs and Search fade and rise in, 200 ms | reduced-motion turns it off |
| Skeletons | text "Loading…" | grey shimmer blocks shaped like the content | one shared skeleton component |

### Key Entities

None: this feature changes presentation only.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-006**: Every route Base has shows the new header, glow and rise-in at desktop and 412 px.
- **SC-001**: On a throttled walk of every Base screen and action, no loading sentence appears in Base's own markup.
- **SC-002**: With reduced motion on, nothing spins or slides anywhere in Base's own markup.
- **SC-003**: Every Base screen still passes an automated accessibility check with no violation in Base's own markup, at desktop and 412 px.
- **SC-004**: Shown the new Home beside the old, the maintainer approves it as both more polished and still ibl.ai.
- **SC-005**: Cards, radii and shadows measure identical across Base's own screens.

## Assumptions

- The ibl.ai spinner is the SDK's own (constitution IV: "its spinner alone while loading").
- Screen-reader announcements reuse the existing message catalog; the visible loading strings become hidden announcements, not deleted copy.
- "Look like Lovable" means matching the polish and energy of modern AI builders, not Lovable's visual identity (constitution X).
- The approved design decisions apply to every page; inside an SDK panel nothing changes.
