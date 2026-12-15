# Feature Specification: The Workspace Around Projects

**Feature Branch**: `002-workspace-home`

**Created**: 2026-12-05

**Status**: Draft

**Input**: User description: "Base's workspace around projects, from screenshots of another app builder's product (features only, in ibl.ai's light design language, never its look, name or wording). Eight parts: (1) Home: a signed-in greeting by the builder's first name and the description box with attach and voice, plus a quiet 'Create an app' start; app building only — no image or video generation. (2) Templates: a gallery of Base-curated starting points under the box on Home and a Templates page with search, a category filter (Websites, Apps) and subcategories (Portfolio, SaaS, Blog, Internal tools, Dashboards, Ecommerce, Events, Education…); picking one starts a project from it. (3) Sidebar: the platform switcher, New project, Search, Projects, Connectors, Automations, and a plan/credits entry for admins that leads to the platform's billing. (4) Projects: search across projects, the empty state with New project, and 'Shared with me' for projects others on the platform shared. (5) Connectors: a catalogue of the platform's connectors by category (Grow, Sell, Communicate, Work, AI), popular ones, an Enabled count, a connector's page with its connection state and Connect, and Add custom; a connected connector is usable by the apps Base builds and by Base's agent. (6) Automations: scheduled tasks the builder asks Base's agent for, listed with their schedule, with 'Schedule a task' and an empty state. (7) Workspace settings: the platform's profile (avatar, name, id), member defaults (a monthly credit limit per member), people, API keys, Base's agent's instructions and skills, domains, privacy, audit logs and data exports — the SDK's own pages where they exist. (8) Onboarding on first sign-in: name with email preferences, role (Founder, Product, Designer, Engineer, Consultant, Marketing/Sales, Operations, Other) and company size (Solo, 2–9, 10–99, 100–999, 1,000+), saved to the user's metadata, skippable, never asked again. No dark mode. English only. Only existing DM endpoints."

## Clarifications

### Session 2026-12-05

- Q: Should Base get a dark theme, as the reference product offers at onboarding? → A: No: Base stays light, and onboarding has no style step.
- Q: Should Home offer image or video generation beside building an app? → A: No: Base builds apps only.
- Q: May this feature add an endpoint the platform lacks? → A: No: only endpoints in production (constitution IX); what none carries goes under Waiting on the Platform.
- Q: Templates and remix were sixth in spec 001's later features. → A: Templates come now, in this feature; remix (starting from another project) stays later.
- Q: Should a scheduled task run Base's agent on a project, changing the app on a schedule? → A: No: a scheduled task runs an agent's prompt and never makes a version; widening it is a later spec.
- Q: Does each template ship a starter app of its own, pictured by a screenshot? → A: Not yet: a template is a brief Base curates, run on Base's one starter and pictured by an icon; templates with their own starters and screenshots follow once versions of them exist.
- Q: How do an admin's instructions for Base's agent reach it without replacing Base's own? → A: As skills: Settings' Base's agent section adds and removes skills, and Base's build instructions are not editable there.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Start from Home or a template (Priority: P1)

A signed-in builder lands on Home: Base greets them by first name and offers the description box,
with a file to attach and voice to dictate. Under it, a gallery of starting points that Base
curates (a portfolio, a SaaS landing page, a blog, an internal tool, a dashboard, a shop, an
events page, a course site…) each shows an icon, a name and one line. Picking one starts a
project from it, with a description already written that the builder can change before sending.
A Templates page holds the whole gallery, with search, Websites/Apps and subcategories.

**Why this priority**: a blank box is the hardest place to start; a starting point that already
looks like what they want gets a builder to a first version sooner.

**Independent Test**: on a throwaway platform, an admin opens Home, picks a template, sends the
description it wrote, and sees version 1, without using any other part of this feature.

**Acceptance Scenarios**:

1. **HOME-01** — **Given** a signed-in admin, **When** they open Home, **Then** it greets them by their first name and offers the description box with attach and voice, and the page is titled "Home · Base". _[Q1/OK-1]_
2. **HOME-02** — **Given** an admin whose account has no name, **When** they open Home, **Then** the greeting reads without a name, never their username or email.
3. **HOME-03** — **Given** Home, **When** the builder types a description and starts it, **Then** a project starts exactly as from the Projects page (spec 001 BUILD-01). _[Q1/OK-10]_
4. **HOME-04** — **Given** Home, **When** it loads, **Then** offers to generate an image or a video appear nowhere.
5. **TPL-01** — **Given** Home, **When** the builder scrolls past the box, **Then** a gallery of Base's templates shows each one's icon, name and one line, and "Browse all" opens the Templates page.
6. **TPL-02** — **Given** the Templates page, **When** the builder searches, or picks Websites or Apps and one or more subcategories, **Then** only matching templates show, with how many matched, and a search with no match says so with a way to clear it. _[Q1/OK-2]_
7. **TPL-03** — **Given** a template, **When** the builder picks it, **Then** a project starts with Base's starter attached and the template's brief waiting in the chat, editable before one Send.
8. **TPL-04** — **Given** a version built from a template, **When** it is ready, **Then** it shows the template's look and pages, changed only as the description asked.
9. **TPL-05** — **Given** a template, **When** its project fails to start, **Then** Base names the failure beside the gallery with a retry, and no second project is created.
10. **TPL-06** — **Given** a 412 px phone, **When** the builder browses templates, **Then** the filters fold into one control, nothing scrolls sideways, and every card is reachable by touch. _[Q1/OK-3]_
11. **HOME-05** — **Given** Home, **When** the platform's list of projects fails, **Then** the recent projects say so in Base's words with a retry, never as if there were none. _[Q1/HOME-1]_
12. **TPL-07** — **Given** a template, **When** the builder picks it, **Then** its project is named after the template ("Blog", then "Blog 2"), never by the first words of its brief. _[Q1/TPL-1]_

---

### User Story 2 - Find any project (Priority: P2)

The sidebar holds what a builder reaches for: the platform switcher, New project, Search,
Projects, Connectors and Automations, and for admins the platform's plan and credits, which lead
to its billing. Search finds a project by its name or its description. Projects splits into the
builder's own and those other builders on the platform started.

**Why this priority**: with more than a handful of projects, a list sorted by time stops being
enough.

**Independent Test**: on a platform with projects from two admins, one admin finds a project by a
word of its description and sees the other admin's projects under their own heading.

**Acceptance Scenarios**:

1. **NAV-01** — **Given** a signed-in admin at desktop width, **When** any signed-in page loads, **Then** the sidebar shows the platform switcher, New project, Search, Projects, Connectors and Automations, the current page marked.
2. **NAV-02** — **Given** an admin, **When** the sidebar shows, **Then** it shows the platform's plan and credit balance as the platform reports them, and choosing it opens the platform's billing.
3. **NAV-03** — **Given** a platform whose billing has no credit account, **When** the sidebar shows, **Then** the plan entry is absent, and nothing says a balance of zero.
4. **NAV-04** — **Given** any page, **When** the builder chooses New project, **Then** Home opens with the box focused.
5. **NAV-05** — **Given** a 412 px phone, **When** the builder opens the menu, **Then** every sidebar entry is there and reachable by touch. _[Q1/OK-6]_
6. **FIND-01** — **Given** projects on the platform, **When** the builder opens Search and types a word from a project's name or description, **Then** matching projects show as they type, each opening its project, and a search with no match says so. _[Q1/OK-4]_
7. **FIND-02** — **Given** the Projects page, **When** the builder picks Mine or Shared with me, **Then** Mine shows only projects they started and Shared with me only projects other builders on the platform started, each with who started it. _[Q1/OK-5]_
8. **FIND-03** — **Given** no projects anywhere on the platform, **When** the builder opens Projects, **Then** it says there are none yet and offers New project; given none of their own but some shared, Mine says so and points to Shared with me.
9. **FIND-04** — **Given** the search fails on the platform, **When** the failure comes back, **Then** Base names it with a retry, and never shows "no match" in its place.
10. **NAV-06** — **Given** a member who is not an admin, **When** any signed-in page loads, **Then** the sidebar holds Home and Profile, with no New project there or in Projects' header: what only an admin may use is not offered. _[Q1/NAV-1]_
11. **NAV-07** — **Given** the platform's settings can't be read, **When** Home, Projects, Search, a project, Connectors, Automations or Settings' Base's agent opens, **Then** Base names the failure with a retry, never an empty page, a list that keeps loading, or another agent standing in for Base's. _[Q1/SHARED-1]_
12. **FIND-05** — **Given** more projects than a page holds, the next ones someone else's, **When** the builder opens Mine or Shared with me, or presses Show more, **Then** every press adds projects of that tab or ends the list, and a tab says there are none only when the platform holds none. _[Q1/FIND-1]_
13. **FIND-06** — **Given** a search that matches more projects than the dialog shows, **When** the results show, **Then** Base says these are the first of them and to narrow the search. _[Q1/FIND-2]_

---

### User Story 3 - Say who you are, once (Priority: P3)

On their first sign-in to Base, a user is asked three short things in turn: their name, their
role and their company's size. Each step can be skipped, and the questions never come back once
answered or skipped. The answers are the user's own, kept on the platform.

**Why this priority**: the name makes Home personal; role and size let Base pick which templates
to show first. Useful, but nothing depends on it.

**Independent Test**: a fresh test account signs in, answers or skips each step, reloads, signs in
again on another browser, and is not asked again; its answers are on the platform.

**Acceptance Scenarios**:

1. **ONB-01** — **Given** a user who has never finished or skipped onboarding, **When** they first reach a signed-in page, **Then** Base asks their full name, then their role (Founder, Product, Designer, Engineer, Consultant, Marketing/Sales, Operations, Other), then their company's size (Solo, 2–9, 10–99, 100–999, 1,000+), showing which step of three they are on. _[Q1/OK-7]_
2. **ONB-02** — **Given** a step, **When** the user skips it or the whole of onboarding, **Then** Base goes on, keeps whatever they already answered, and never asks again.
3. **ONB-03** — **Given** a finished onboarding, **When** the user signs in again in another browser, **Then** they land where they were going without being asked, and the platform holds their name, role and size.
4. **ONB-04** — **Given** a name typed at onboarding, **When** Home loads, **Then** it greets them by its first word.
5. **ONB-05** — **Given** an empty name or one longer than the platform accepts, **When** they go on, **Then** the problem is named beside the field and nothing is saved.
6. **ONB-06** — **Given** saving fails on the platform, **When** the failure comes back, **Then** Base names it with a retry and keeps what they typed. _[Q1/ONB-1]_
7. **ONB-07** — **Given** a description typed on base.iblai.me before sign-in (spec 001 START-02), **When** onboarding finishes or is skipped, **Then** the description still reaches its new project.
8. **ONB-08** — **Given** a role picked at onboarding, **When** Home's gallery shows, **Then** the templates for that role come first.
9. **ONB-09** — **Given** an account that already has a name, **When** onboarding asks for it, **Then** the field holds that name, and going on without changing it writes nothing. _[Q1/ONB-2]_

---

### User Story 4 - Run the platform from Settings (Priority: P4)

An admin opens Settings to see and change how their platform works for Base: its name, logo and
id; a monthly credit limit for each member; its people; its API keys; the instructions and
skills of Base's agent; its custom domains; and its audit log. Each part is the platform's own
page wherever the SDK has one.

**Why this priority**: admins can already do most of this on the platform; Settings puts it in one
place inside Base.

**Independent Test**: on a throwaway platform, an admin renames it, sets a default monthly limit
for members, creates and revokes an API key, and finds those changes in the audit log.

**Acceptance Scenarios**:

1. **SET-01** — **Given** an admin, **When** they open Settings, **Then** its sections are Platform, Members' credit limits, Base's agent and Audit log, each with its own title (spec 005: listed in the sidebar; People, API keys and Domains open from the SDK footer). _[Q1/SET-1]_
2. **SET-02** — **Given** Platform, **When** the admin changes the name or logo and saves, **Then** after a reload the platform holds the change, and the platform's id shows with a copy button.
3. **SET-03** — **Given** Members' credit limits, **When** the admin sets a default monthly limit for members, or one for a single member, **Then** the platform holds it, and a member over their limit is refused by the platform when they spend.
4. **SET-04** — **Given** API keys, **When** the admin creates a key, **Then** its secret shows once with a copy button and never again, and revoking a key asks first. _Superseded by spec 005: API keys opens from the SDK footer's API row, not Settings._
5. **SET-05** — **Given** Base's agent, **When** the admin adds a skill to it, **Then** Base's next request on the platform follows it, and Base's own build instructions stay in force and cannot be removed there.
6. **SET-06** — **Given** Domains, **When** the admin adds a custom domain, **Then** Base shows the records to set and whether the platform has verified it. _Superseded by spec 005: Domains opens from the SDK footer's Advanced row, not Settings._
7. **SET-07** — **Given** Audit log, **When** it opens, **Then** it lists the platform's recent changes with who, what and when, a page at a time. _[Q1/OK-9]_
8. **SET-08** — **Given** a member who is not an admin, **When** they open Settings, even by its address, **Then** Base shows only their own profile, and the platform refuses the admin sections. _[Q1/OK-8]_

---

### User Story 5 - Connect the tools an app needs (Priority: P5)

An admin opens Connectors to give the platform's agents access to outside tools (email, payments,
maps, spreadsheets, calendars and so on). The catalogue shows popular connectors and everything
the platform offers, with search and an Enabled count. A connector's page says whether it is
connected and offers Connect, by signing in to the tool or with a key. An admin can add a custom
one by its address. A connected connector can be given to Base's agent and to the agents of the
apps Base builds.

**Why this priority**: valuable for apps that talk to outside services, and the largest part of
this feature.

**Independent Test**: on a throwaway platform, an admin connects one key-based connector, sees the
Enabled count rise, gives it to Base's agent, and removes it again.

**Acceptance Scenarios**:

1. **CONN-01** — **Given** an admin, **When** they open Connectors, **Then** it shows the platform's popular connectors first, then all of them, each with its name and icon, and the number enabled on the platform.
2. **CONN-02** — **Given** the catalogue, **When** the admin searches or picks a category the platform's catalogue carries, **Then** only matching connectors show, and no match says so.
3. **CONN-03** — **Given** a connector's page, **When** it opens, **Then** it says what the connector does, whether it is connected, and offers Connect.
4. **CONN-04** — **Given** a connector that signs in to its tool, **When** the admin connects it, **Then** they sign in to the tool, come back to the connector's page, and it says connected.
5. **CONN-05** — **Given** a connector that takes a key, **When** the admin enters it and connects, **Then** the platform checks it, and a wrong key is named beside the field with nothing saved.
6. **CONN-06** — **Given** Add Connector, **When** the admin gives a name and an address and saves, **Then** it joins the catalogue, on for Base's agent. _[Q1/CONN-1]_ _(The platform saves it without checking that the address answers: Waiting on the Platform.)_
7. **CONN-07** — **Given** a connected connector, **When** the admin gives it to Base's agent, **Then** the agent can use it in its next request, and taking it away again asks first.
8. **CONN-08** — **Given** a connector the admin added, **When** they remove it, **Then** Base asks first, and afterwards the platform no longer lists it, so no agent can use it.
9. **CONN-09** — **Given** a member who is not an admin, **When** they open Connectors, even by its address, **Then** Base says connecting needs an admin, and the platform refuses the change. _[Q1/OK-8]_

---

### User Story 6 - Let Base's agent work on a schedule (Priority: P6)

An admin schedules a task: what an agent on the platform should do, and when (once, daily,
weekly, or a schedule of their own). Automations lists the platform's scheduled tasks with what
each does, its schedule, when it last ran and how that went, and each can be paused, changed or
deleted.

**Why this priority**: useful once apps exist (a weekly report, a daily check); nothing else
depends on it.

**Independent Test**: on a throwaway platform, an admin schedules a task a minute away, sees its
run and result in the list, pauses it, and deletes it.

**Acceptance Scenarios**:

1. **AUTO-01** — **Given** no scheduled task, **When** an admin opens Automations, **Then** it says there are none yet and offers Schedule a task.
2. **AUTO-02** — **Given** Schedule a task, **When** the admin writes what to do, picks an agent and a schedule and saves, **Then** the task is listed with its schedule in words ("Every Monday at 9:00") and its next run.
3. **AUTO-03** — **Given** a task that has run, **When** the admin opens it, **Then** each run shows when, how it ended, and what the agent answered.
4. **AUTO-04** — **Given** a task, **When** the admin pauses, changes or deletes it, **Then** the platform holds the change after a reload; deleting asks first. _[Q1/AUTO-1]_
5. **AUTO-05** — **Given** a schedule the platform does not accept, or an empty task, **When** the admin saves, **Then** the problem is named beside its field and nothing is saved.
6. **AUTO-06** — **Given** a member who is not an admin, **When** they open Automations, even by its address, **Then** Base says scheduling needs an admin, and the platform refuses the change. _[Q1/OK-8]_

---

### Edge Cases

- A builder with one platform sees the platform switcher as the platform's name only.
- A template whose starter fails to download refuses to start, named, with nothing created.
- A search typed fast sends one request per pause, and shows only the latest answer.
- Onboarding is never shown on base.iblai.me, on sign-in pages or to a signed-out visitor.
- A connector the platform removed while its page is open says so on the next action.
- A scheduled task whose agent was deleted is listed with that reason and cannot run.
- Every new page has its own title (constitution VII) and works at 412 px by touch.

## Requirements *(mandatory)*

### Functional Requirements

**Home and templates**

- **FR-001**: Base MUST open signed-in builders on Home, greeting them by the first word of their account's name, with the description box, attach and voice; no image or video generation anywhere.
- **FR-002**: Base MUST offer a gallery of templates it curates, each a starter app with a icon, a name, a one-line summary, a category (Websites or Apps), one or more subcategories, and a brief that starts a project from it.
- **FR-003**: The Templates page MUST search templates by name and summary and filter them by category and subcategory, saying how many matched.
- **FR-004**: Picking a template MUST start a project as spec 001 does, with Base's starter attached and the template's brief waiting in the chat.

**Navigation and finding**

- **FR-005**: The sidebar MUST hold the platform switcher, New project, Search, Projects, Connectors, Automations and, for admins, the platform's plan and credits linking to its billing; on a phone, the same entries in the menu.
- **FR-006**: Search MUST find the platform's projects by name and description through the platform's own search.
- **FR-007**: Projects MUST split into Mine and Shared with me by who started each project.

**Onboarding**

- **FR-008**: On a user's first signed-in page, Base MUST ask name, role and company size in three skippable steps, and MUST NOT ask again once finished or skipped.
- **FR-009**: The name MUST be saved to the user's account; role, size and whether onboarding is done MUST be saved to the user's own platform metadata.

**Settings**

- **FR-010**: Settings MUST offer, for admins: the platform's name, logo and id; a default and per-member monthly credit limit; its people; its API keys; Base's agent's added instructions and skills; custom domains; and the audit log — the SDK's own page for each where it has one.
- **FR-011**: Base's build instructions MUST stay in force whatever instructions an admin adds to Base's agent.

**Connectors and automations**

- **FR-012**: Connectors MUST list the platform's connectors (popular first), search them, count those enabled, show each one's state, connect it by sign-in or key, add a custom one, disconnect one, and give one to or take one from Base's agent.
- **FR-013**: Automations MUST list the platform's scheduled agent tasks with their schedule in words, next and last run and its result, and let an admin create, pause, change and delete them.

**Throughout**

- **FR-014**: Every read and write MUST go through an endpoint the platform has in production (constitution IX); Base keeps nothing of its own besides the templates it ships.
- **FR-015**: Admin-only parts (Settings' admin sections, Connectors, Automations, plan and credits) MUST be offered only to admins, and the platform MUST be what refuses anyone else.
- **FR-016**: Every failure MUST be named in Base's words with a retry; no empty list or zero stands in for a failure.
- **FR-017**: Every new page MUST have its own title, work at 412 px by touch, and name every control by its visible text; Base stays light, in ibl.ai's look (constitution IV), English only (VIII).
- **FR-018**: Nothing of the reference product's name, copy, design or assets is used (constitution X); every string is Base's own.

### Key Entities

- **Template**: a starting point Base ships: an icon, a name, a summary, a category, subcategories, the roles it suits, and the brief that starts a project from it.
- **Onboarding answers**: a user's role, company size and whether onboarding is done, in their own platform metadata; their name in their account.
- **Connector**: a tool the platform can connect: name, icon, what it does, how it connects (sign-in, key, or custom address), whether it is enabled, and which agents may use it.
- **Scheduled task**: what an agent does and when: its prompt, its agent, its schedule, whether it is paused, and its runs with their results.
- **Member credit limit**: a monthly spend limit, the platform's default for members or one member's own.

### Waiting on the Platform

- **Connector categories** — if the platform's catalogue carries no category, Base shows popular and all connectors with search, and no categories (CONN-02).
- **Transferring a platform's ownership** — the platform has no endpoint for it; Settings does not offer it.
- **Exporting a platform's data** — the platform has no platform-wide export; Settings does not offer it.
- **Privacy settings** — no platform endpoint holds them; Settings does not offer them.
- **Email preferences** — no endpoint found for a user's product-news emails; onboarding does not ask.
- **Shared with me for members** — the platform lists other people's projects only to admins; members, who cannot build (spec 001), see none.
- **A custom connector checked before it is kept** — the platform saves a custom connector whatever its address answers and lists it as on (one at an address that answers nothing was saved on 2026-12-15); the SDK's form shows no check, so Base cannot say whether a connector works until an agent uses it (CONN-06). _[Q1/CONN-3]_
- **Connectors in plain words** — under Base's Connectors title the SDK's panel speaks of MCP, "your agent", transports and "OAuth service for MCP server at … via DCR", and offers a date range; Base shows the panel as the SDK draws it until the SDK words it for people. _[Q1/CONN-2]_
- **Accessible SDK panels** — inside the SDK's own markup, axe fails on Automations (three counters' labels at 3.37:1, the empty log's line at 2.6:1, each task row a button that holds buttons) and on Settings' Platform (five icon buttons with no name); Base's own markup on both passes. Spec 001's Accessible SDK pages, seen on this feature's pages. _[Q1/AUTO-2, Q1/SET-3]_
- **Members' credit limits without a credit account** — on a platform with no credit account the SDK's tab opens on Credits, says "AVAILABLE 0 Credits" and logs three 400s, while Billing on the same platform says billing is off (spec 008 CRED-17); the limits tabs beside it work. Spec 005's follow-up, seen again. _[Q1/SET-2]_

### Follow-ups Outside This Feature

- **Remix** — start a project from another project instead of a template.
- **The starter's App settings form** — Admin → Organization still shows the starter's example form (app name, welcome message, support address), which nothing in Base reads, with its words outside the catalog. Either Base uses those settings or the form goes; the page keeps the SDK's organization panel either way. _[Q1/SHARED-2]_
- Spec 001's later features keep their order: versions and revert, point-and-describe edits, a code view, databases and the rest of an app's backend, GitHub sync.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A builder new to Base starts a project from a template in under one minute from Home, and sees its first version within 10 minutes, 9 times in 10.
- **SC-002**: A project is found by a word of its name or description in under 10 seconds on a platform with 100 projects.
- **SC-003**: Onboarding takes under 30 seconds to finish or skip, and no user is ever asked twice.
- **SC-004**: Every change made in Settings, Connectors or Automations is what the platform holds after a reload, 10 times in 10.
- **SC-005**: Every admin-only change, attempted by a member directly against the platform, is refused by it.
- **SC-006**: Every new page passes an automated accessibility check with no violation in Base's own markup, and works at 412 px by touch.

## Assumptions

- Builders are admins of their platform (spec 001); members see only their profile and the notice that building needs an admin.
- Templates are files Base ships, like its default starter, curated by Base's maintainers; at least one per subcategory listed in the input, starting with eight.
- Template pictures are icons until templates have screenshots of their own; never another product's images.
- Popular connectors are those the platform's catalogue marks featured.
- A scheduled task runs an agent's prompt; it does not change a project's app unless that agent is Base's on that project, which this feature does not offer.
- Settings' People section is the SDK's existing user management, already in Base's admin area.
- The credit limit's currency and period are the platform's own.
- Not in this feature: dark mode, image or video generation, Slack or Git settings, workspace handles, groups, identity providers, announcements, event hooks, build secrets, a managed registry, an MCP server for Base itself, and the upgrade offer beyond linking to the platform's billing.
