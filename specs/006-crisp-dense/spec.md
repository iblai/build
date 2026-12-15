# Feature Specification: Crisp and Dense

**Feature Branch**: `006-crisp-dense`

**Created**: 2026-12-05

**Status**: Draft

**Input**: User description: "UI still too ugly . make it look better"

## Scope

After specs 003 and 005 the maintainer still finds Base ugly. Fixing single defects did not
change how it feels, so this feature changes the direction: Base becomes **crisp and dense**,
in the manner of the best developer tools: less empty space, a tighter type scale, lists that
carry information at a glance, and colour only where it means something. It stays ibl.ai: its
blue, Open Sans, Lucide icons and the SDK's sidebar, which keeps its look (maintainer's choice).

What the current screens show (2026-12-05, 1440 × 900): an 80 px top bar that is mostly
empty; page headers and gaps that push content below the fold; the Projects list as plain text
rows whose state is grey words; a decorative glow on every page; template cards whose 88 px
covers dominate; Home's templates pushed under a tall prompt.

## Clarifications

### Session 2026-12-05

- Q: Which direction? → A: Crisp and dense (Linear/Vercel-like): tighter spacing, a 56 px top bar, a stronger type hierarchy, rows with a picture, a status pill and the time, colour only where it means something.
- Q: May the SDK's sidebar change? → A: No: it keeps its look and its footer; the redesign is the content area, the top bar, lists and cards.

## Design Decisions

| Departure from the current look | Approved |
|---|---|
| The direction: crisp and dense, colour only where it means something | 2026-12-05 |
| Home's and the landing page's composer keeps spec 003's 16 px gradient ring, the one element off the 8 px radius | follows from spec 003's approval |
| The faint glow leaves every page but Home's and the landing page's prompt (reverses spec 003 LOOK-14), as decoration the direction drops | follows from the direction |

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Lists that say what matters at a glance (Priority: P1)

A builder opens Projects and, without opening anything, sees each project's picture, name,
state, latest version, its address once published and when it last changed.

**Why this priority**: Projects is where a builder comes back to every day; today it is the plainest page.

**Independent Test**: open Projects with built, building, failed and empty projects; each row shows its state as a coloured pill.

**Acceptance Scenarios**:

1. **DENSE-01** — **Given** a project list, **When** it shows, **Then** each row holds a square picture told apart by the project (its initials on its own colour), the name, a state pill, the latest version with its address when published, and the relative time, in one row at most 64 px tall. _[Q1/OK-1]_
2. **DENSE-02** — **Given** projects in different states, **When** the list shows, **Then** Ready is a green pill, Building a blue pill with a moving dot (still under reduced motion), Failed a red pill, No version yet a grey pill, each with its words. _[Q1/OK-2]_
3. **DENSE-03** — **Given** the Projects page, **When** it opens, **Then** Mine/Shared with me and a Search control sit on one line above the list, and Search opens the project search. _[Q1/OK-3]_
4. **DENSE-04** — **Given** a 412 px phone, **When** Projects opens, **Then** each row keeps its picture, name and pill; the version line and time wrap under the name.

---

### User Story 2 - Pages that use their space (Priority: P1)

Every signed-in page shows its content high on the screen under a compact top bar and header.

**Why this priority**: empty space is the main reason the pages feel unfinished.

**Independent Test**: at 1440 × 900, measure where the first content starts on each page.

**Acceptance Scenarios**:

1. **DENSE-05** — **Given** any signed-in page, **When** it opens, **Then** the top bar is 56 px tall and holds the trail, the mode switch, the bell and the account. _[Q1/OK-4]_
2. **DENSE-06** — **Given** any page with a header, **When** it opens, **Then** the header's title is 20 px, its description 13–14 px, and the page's first content starts no lower than 150 px from the top of the window at 1440 × 900.
3. **DENSE-07** — **Given** Home, **When** it opens, **Then** the greeting and prompt sit in the upper half, followed by the builder's recent projects (up to 5 rows, as on Projects) and then four templates in one row; an admin with no projects sees the templates only. _[Q1/OK-5]_
4. **DENSE-08** — **Given** the Templates page at 1440 px, **When** it opens, **Then** cards sit four to a row with a 56 px cover, and the filters fit on one line above them. _[Q1/OK-6]_
5. **DENSE-09** — **Given** any signed-in page but Home, **When** it opens, **Then** no decorative glow shows; Home's and the landing page's prompt keep theirs. _[Q1/OK-7]_

---

### User Story 3 - One quiet visual system (Priority: P2)

Cards, rows, pills, inputs and buttons share one radius, one border and one set of type sizes.

**Why this priority**: consistency is what makes dense read as crisp rather than crowded.

**Independent Test**: sample the computed styles of every card, row, input and button across Home, Projects, Templates and Settings.

**Acceptance Scenarios**:

1. **DENSE-10** — **Given** Base's cards, rows and inputs, **When** sampled, **Then** they share one radius (8 px) and one 1 px border colour, and no shadow larger than a hairline outside hover.
2. **DENSE-11** — **Given** Base's text, **When** sampled, **Then** it uses only 12, 13, 14, 16 and 20 px (24 px and up on Home's greeting and the landing headline).
3. **DENSE-12** — **Given** colour, **When** sampled, **Then** besides grey and white it appears only in the primary button, links, state pills, the project pictures and template covers.

### Edge Cases

- A project name longer than the row: cut with an ellipsis, the full name on hover.
- A project whose name starts with a digit or symbol: its picture shows the first two letters or digits.
- A list of one project, or none: Home shows only the prompt and templates; Projects shows its empty state.
- Reduced motion: the Building dot stays still; nothing else moves beyond spec 003's.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Project rows MUST show picture, name, state pill, latest version (and address when published) and relative time, at most 64 px tall at desktop.
- **FR-002**: A project's picture MUST be derived from the project alone (same project, same picture) and need no new request.
- **FR-003**: State MUST be shown by a pill whose colour matches its meaning (ready, building, failed, none), always with its words.
- **FR-004**: The top bar MUST be 56 px; page headers compact (20 px title); first content at most 150 px from the window top at 1440 × 900.
- **FR-005**: Home MUST show the prompt, then recent projects (up to 5), then one row of templates.
- **FR-006**: Templates MUST show four cards to a row at 1440 px with 56 px covers.
- **FR-007**: The decorative glow MUST appear only behind Home's and the landing page's prompt.
- **FR-008**: Cards, rows and inputs MUST share an 8 px radius and one border colour; text sizes MUST come from the scale in DENSE-11.
- **FR-009**: The SDK's sidebar and panels MUST keep their look (spec 003 FR rule; maintainer's choice).
- **FR-010**: Spec 005's gains stay: one navigation per destination, the trail, readable buttons, row-shaped placeholders, balanced headlines; spec 004's platform logo stays.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: At 1440 × 900, Projects shows at least 9 project rows above the fold (today: 8 with larger gaps and no information beyond name and words).
- **SC-002**: Every signed-in page's first content starts within 150 px of the window top.
- **SC-003**: A builder can tell each project's state from across the room: 100% of rows carry a coloured pill.
- **SC-004**: The maintainer judges the before/after screenshots of Home, Projects, Templates and Settings as better.

## Assumptions

- The project picture is a monogram on a colour from BRAND.md's palette, chosen from the project's id; a real screenshot of the app would need a new service (constitution IX).
- "Address when published" uses what the project already holds (spec 001 publish); unpublished shows the version only.
- Light only, English only, as before.
