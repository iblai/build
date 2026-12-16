# Feature Specification: Describe, Build, Publish

**Feature Branch**: `001-describe-build-publish`

**Created**: 2026-12-02

**Status**: Draft

**Input**: User description: "Base's core loop: describe an app, watch an ibl.ai agent build it, publish it. Someone signs in to base.iblai.me with their ibl.ai account and picks the platform they build on (a Base workspace is an ibl.ai platform where they are admin). They describe an app or website in plain words. Base creates a project for it, and an ibl.ai agent builds the app on that platform in a chat that sits beside a preview. Each version the agent finishes is deployed to the project's own preview address and shown in the preview, with desktop, tablet and phone widths, a page picker and a refresh, so the builder sees each version a few minutes after asking. The chat shows what the agent is doing while it works and what each version changed, and what the work costs as it runs (the agent's time is billed to the builder's credits). The builder refines the app by talking, then publishes it to its own address on ibl.ai hosting, and can publish later changes or take the app down. A projects list shows every project on the platform with its latest version and whether it is published, and opens any of them. The landing page is public: a visitor can type a description there, and it is kept through sign-in. Apps Base builds come with ibl.ai sign-in, agents, users and data, because they are built on the platform. Who: anyone with an ibl.ai account who builds on a platform where they are admin; the people the built apps are for are that platform's users. Out of this feature, in order, as later features: versions and revert, point-and-describe edits on the preview, a code view, databases and the rest of an app's backend, GitHub sync, templates and remix. Known platform limits (constitution IX, existing endpoints only): the platform has no live preview (the agent's machine is fresh every turn and nobody can reach it), keeps no per-project workspace, and publishes only for a platform's admin or a platform token. A fast live preview and a per-project workspace go under 'Waiting on the Platform'; this feature shows each version by deploying it. Lovable (lovable.dev) is the reference for what people expect of such a builder; nothing of its code, copy, design or names is used (constitution X)."

## Clarifications

### Session 2026-12-02

- Q: May Base's agent change things on the builder's platform beyond the app's own files and its deploys, such as creating agents or changing settings? → A: Only the app: the agent writes the app and deploys it; anything the app needs on the platform (its agent, settings) the builder sets up in the built app's own first-run screen.
- Q: Should a request stop by itself after a set amount of agent time? → A: Yes: at 15 minutes of agent time the request pauses, nothing finished is lost, and the chat offers Continue.
- Q: What should the agent do with a description that leaves big choices open? → A: Build its best guess right away and say in the chat what it assumed, so the next request can correct it.
- Q: Can one builder have several projects building at the same time? → A: Yes, any number; each bills while it runs and pauses at 15 minutes.

### Session 2026-12-09

- Q: The platform never moves a project's `updated_at` while Base works on it, so the list runs by creation. What decides "most recently worked on"? → A: The project's last request: Base touches the project's row when a request starts, so the platform's `updated_at` follows the work.
- Q: When Base can't read one owner's records, should the whole list fail? → A: No. Every other project is listed as usual, and that owner's projects say why, in Base's words.
- Q: A step of a version's preparation can't reach the platform. Must the builder reopen the project to go on? → A: No. The preview says the version isn't ready yet and why, with Try again, which prepares it again.

### Session 2026-12-17

- Q: Each reply that hands over a version shows the version's archive as a file card in the chat. Keep it? → A (maintainer): No. Base hides the card in its own chat, without asking the SDK for a switch; versions open from the preview and the version list (BUILD-25).
- Q: A project's page scrolls as a whole, far below the composer. What should scroll? → A (maintainer): Only the chat and the preview, each inside its pane; the page never does (BUILD-28).
- Q: `/start` offered a free platform to an admin of one: it read the list of platforms the browser kept, which a sign-in empties. What decides? → A: The list the platform answers when `/start` opens; one that doesn't load is named with Try again, never taken for no platform (START-06, START-07).
- Q: While a version is prepared and none is ready, the preview said "No version yet" under its own spinner. What shows there? → A (maintainer): The wait, as above it; "No version yet" only when no version is on its way (PREV-07).
- Q: A request that changed the app can end with no version handed over, and Try again redid the whole request. What should Base do? → A (maintainer): Recover the version the platform saved, if any; otherwise hand it over automatically, with no click. The notice and its Try again stay for a request the platform saved nothing of, and for a hand-over that misses too (BUILD-29–31).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Build an app by describing it (Priority: P1)

A builder, signed in on a platform where they are an admin, describes an app or website in plain
words. Base creates a project for it, and Base's agent builds the app on that platform in a chat
that sits beside a preview. While the agent works, the chat shows what it is doing, how long it
has worked and what that has cost. When it finishes, the chat says what it built and what changed,
and a few minutes later that version appears in the preview, served from the project's own preview
address. The builder asks for changes in the same chat; each finished change becomes the next
version.

**Why this priority**: describing an app and seeing it is what Base is. Publishing and the
projects list matter only once this works.

**Independent Test**: on a throwaway platform, an admin describes a one-page app, sees version 1
in the preview, asks for one change and sees version 2, without publishing or opening the
projects list.

**Acceptance Scenarios**:

1. **BUILD-01** — **Given** an admin on a platform with credits, **When** they describe an app and start it, **Then** a project named after the description opens with the description waiting in its chat and Base's starter attached, one Send makes the description the chat's first message, and the agent's work appears in the chat as it happens. _Superseded in part by spec 007 SEED-01: nothing is attached; the agent fetches ibl.ai’s base skills itself._
2. **BUILD-02** — **Given** the agent has just finished a request, **When** the version is ready, **Then** the chat says what was built and which files changed, the preview shows that version from the project's preview address, and a screen reader hears that the version is ready.
3. **BUILD-03** — **Given** a project with a ready version, **When** the builder asks for a change, **Then** the preview keeps showing the ready version while the agent works and switches to the new one once it is ready.
4. **BUILD-04** — **Given** the agent is working, **When** the builder looks at the request, **Then** it shows how long the agent has worked and the platform's credit balance.
5. **BUILD-05** — **Given** a platform where nobody has built with Base yet, **When** the first builder starts a project, **Then** Base sets up its agent on that platform and checks that the agent's machine works there, says that it is doing so, and then starts the build.
6. **BUILD-06** — **Given** a builder who has never sent a request on this platform, **When** they are about to start their first, **Then** Base says that building uses the platform's credits, before anything is spent.
7. **BUILD-07** — **Given** the platform's credits have run out, **When** the builder sends a request, **Then** the platform refuses it, the chat says the credits ran out and shows how to add them, and every version already ready stays.
8. **BUILD-08** — **Given** the agent's request fails on the platform, **When** the failure comes back, **Then** the chat names it in Base's words and offers to send the same request again.
9. **BUILD-09** — **Given** a version whose app does not build, **When** its preview cannot be prepared, **Then** that version is marked failed with the reason in plain words and the build's last lines, the preview keeps the last ready version, and one action asks the agent to fix that error.
10. **BUILD-10** — **Given** the agent is working, **When** the builder stops it, **Then** Base shows it stopping until the agent's current step ends, the request ends without a new version, and the preview keeps the last ready version.
11. **BUILD-11** — **Given** the agent is working or a typed request is unsent, **When** the builder tries to leave the project or close the page, **Then** Base asks before leaving.
12. **BUILD-12** — **Given** a project another admin of the platform started, **When** a builder opens it, **Then** they see its chat, versions and preview read-only, with who can continue it, and no way to send a request, publish it or take it down.
13. **BUILD-13** — **Given** an empty description, or one longer than the platform accepts, **When** the builder tries to start, **Then** nothing starts and the problem is named beside the box. _[Q1/OK-2]_
14. **BUILD-14** — **Given** a member of the platform who is not an admin, **When** they try to start a build, even by asking the platform directly, **Then** the platform refuses it, and Base never offered it to them.
15. **BUILD-15** — **Given** a 412 px wide phone, **When** the builder works on a project, **Then** chat and preview are two views they switch between, nothing scrolls sideways, and every control is reachable by touch. _[Q1/OK-8]_
16. **BUILD-16** — **Given** only a keyboard, **When** the builder writes and sends a request, stops the agent and moves between the chat and the preview, **Then** each of those works from the keyboard and every control is named with its visible text.
17. **BUILD-17** — **Given** a description of an app that needs its own agent (a help desk, say), **When** its first version is ready, **Then** nothing on the platform has changed besides the app's deploys, and the app's first-run screen lets the builder pick or create its agent.
18. **BUILD-18** — **Given** a request that reaches 15 minutes of agent time, **When** the limit is reached, **Then** Base stops it as in BUILD-10, versions already ready stay, and the chat offers Continue, which asks the agent to carry on.
19. **BUILD-19** — **Given** a thin description ("a CRM"), **When** the agent finishes, **Then** the first version exists without the agent having asked anything first, and the chat lists what the agent assumed.
20. **BUILD-20** — **Given** the agent finished a request and handed its version over, **When** the chat reports an error anyway (the connection dropped, a late error), **Then** the version appears as the platform saved it, and no failure is shown.
21. **BUILD-21** — **Given** a request whose version the agent hands over as a file, **When** the request ends, **Then** the chat keeps its full width: no editor or canvas opens inside it, and the chat offers none. _[Q1/BUILD-1]_
22. **BUILD-22** — **Given** a project, on a platform Base set up before or now, **When** the builder opens its chat, **Then** the chat names the agent "Base", never an internal name. _[Q1/BUILD-2]_
23. **BUILD-23** — **Given** Base's instructions to its agent, **When** the agent hands a version over, **Then** it shares the file Base's hand-over command just named, a plain name new to the request (`app-<time>.zip`) built without code the platform could change, so the chat shows a file name, never a piece of code. _[Q1/BUILD-3]_
24. **BUILD-24** — **Given** a 412 px wide phone, **When** the builder opens a project's chat, **Then** the chat's frame starts and ends on the same lines as the project's title. _[Q1/BUILD-4]_
25. **BUILD-25** — **Given** a request that hands over a version, **When** its reply shows in the chat, **Then** no file card for the version's archive shows with it, so nothing in the chat opens an editor; the version opens in the preview and the version list. _[Q1/BUILD-5]_
26. **BUILD-26** — **Given** a project with two versions, **When** version 1's archive is read (to prepare it, publish it or list its pages), **Then** it is still version 1's app: each request hands over a new archive, which no later one replaces.
27. **BUILD-27** — **Given** a project with a version, **When** a request ends with no new reply, or with a reply that hands over an archive a version already holds, **Then** no version is made of it.
28. **BUILD-28** — **Given** a project whose conversation is longer than the chat, **When** the builder scrolls anywhere on its page, **Then** only the chat or the preview scrolls, inside its own pane; the page itself never scrolls, and nothing waits below the composer.
29. **BUILD-29** — **Given** a request that changed the app, **When** it ends with no hand-over in the chat's reply but one in the reply the platform saved, **Then** the version appears from the saved reply, and no notice shows.
30. **BUILD-30** — **Given** a request that changed the app and that the platform saved, **When** it ends with no hand-over anywhere, **Then** Base asks the agent in the chat, once, to hand the app over, and the version that comes carries the first request's account and changed files.
31. **BUILD-31** — **Given** a request that changed the app, **When** the platform saved nothing of it, or Base's hand-over request hands nothing over either, **Then** the chat says the agent couldn't hand the version over, with Try again, and Base sends nothing more by itself; after a missed hand-over, Try again asks for the hand-over again, not the whole request.

---

### User Story 2 - Publish the app (Priority: P2)

When a version is right, the builder publishes it to the app's own address on ibl.ai hosting. The
first time, they choose the address. Later, when newer versions are ready, Base shows that the
live app is behind and publishes the changes to the same address. The builder can take the app
down; the project stays.

**Why this priority**: publishing turns a preview into something the platform's users can use; it
closes the core loop.

**Independent Test**: on a throwaway platform with a project that has a ready version, publish it,
open its address and sign in there, publish a later version, then take it down.

**Acceptance Scenarios**:

1. **PUB-01** — **Given** a ready version of a project never published, **When** the builder chooses to publish, **Then** Base asks for the app's address, suggesting one made from the project's name.
2. **PUB-02** — **Given** the address field, **When** the builder enters characters or a length the platform does not allow, **Then** Base names the problem beside the field and sends nothing. _[Q1/OK-5]_
3. **PUB-03** — **Given** an address someone already uses, **When** the builder publishes to it, **Then** Base says beside the field that it is taken, and nothing is published.
4. **PUB-04** — **Given** a free address, **When** the builder publishes, **Then** Base shows the publish in progress, then that the app is live with its address as a link; at that address the app opens and its sign-in works. _[Q1/OK-6]_
5. **PUB-05** — **Given** a published app and a newer ready version, **When** the builder looks at the project, **Then** Base shows there are changes not yet published, and publishing them puts the newest ready version live at the same address.
6. **PUB-06** — **Given** a published app, **When** the builder takes it down and confirms, **Then** the address stops serving the app and is freed, the project and its versions stay, and publishing again asks for an address.
7. **PUB-07** — **Given** a publish in progress, **When** the builder publishes again, **Then** Base says one is already in progress and starts no second one.
8. **PUB-08** — **Given** a publish that fails, **When** the platform reports it, **Then** Base names the failure and offers to try again, and the address keeps serving what it served before.
9. **PUB-09** — **Given** a member of the platform who is not an admin, **When** they try to publish or take an app down, even by asking the platform directly, **Then** the platform refuses it, and Base never offered it to them.
10. **PUB-10** — **Given** a version just published, **When** the dialog says it is live, **Then** it says nothing of a version replacing another. _[Q1/PUB-1]_
11. **PUB-11** — **Given** a project whose name is longer than a suggested address holds, **When** the builder opens Publish, **Then** the suggested address ends at a whole word of the name. _[Q1/PUB-2]_

---

### User Story 3 - Come back to any project (Priority: P3)

Base opens on a list of every project on the platform: its name, its latest version and when, and
whether it is building, ready, failed, published, or published with changes not yet live. Any
project opens from the list where it was left, and a new project starts from the same screen.

**Why this priority**: builders leave and come back; without the list a project is reachable only
by its address.

**Independent Test**: on a throwaway platform with projects in each state, the list shows each one
correctly and opens each.

**Acceptance Scenarios**:

1. **PROJ-01** — **Given** a platform with projects, **When** a builder opens Base, **Then** the list shows every project on that platform, most recently worked on first, each with its name, its latest version and when, and its state. _(Spec 002 FR-007: the list is on Projects, split into Mine and Shared with me.)_
2. **PROJ-02** — **Given** the list, **When** the builder opens a project, **Then** it opens with its chat and its latest ready version in the preview.
3. **PROJ-03** — **Given** a platform with no projects, **When** a builder opens Base, **Then** the list says there are none yet and offers the description box. _(Spec 002 FIND-03: through New project, which opens Home's box.)_
4. **PROJ-04** — **Given** more projects than one page holds, **When** the builder reaches the end of the page, **Then** the list offers the next page, or says how many it left out.
5. **PROJ-05** — **Given** a builder who is an admin of two platforms, **When** they switch platform, **Then** the address names the new platform and the list shows only its projects.
6. **PROJ-06** — **Given** a member of the platform who is not an admin, **When** they open Base there, or a project's address directly, **Then** Base says building on that platform needs an admin and shows no project, and the platform refuses to give them the projects. _[Q1/OK-3]_
7. **PROJ-07** — **Given** the list fails to load, **When** the failure comes back, **Then** Base names it with a retry, and never shows an empty list in its place. _[Q1/OK-4]_
8. **PROJ-08** — **Given** a project with versions, a published app and a request in progress, **When** the builder reloads the page, **Then** Base shows the same project, versions, chat, publish state and request in progress, as the platform holds them.
9. **PROJ-09** — **Given** a builder who started requests on two projects, **When** they open the list while both run, **Then** both show as building, and each request goes on without waiting for the other.
10. **PROJ-10** — **Given** a signed-in builder, **When** they open the address of a platform they are not on, **Then** Base says it is not one of their platforms and offers theirs, and they stay signed in. _[Q1/SHARED-1]_
11. **PROJ-11** — **Given** a signed-in user, **When** they open `main`'s address, **Then** Base says it does not build there and offers to choose a platform, within seconds, never a page that keeps loading. _[Q1/SHARED-2]_
12. **PROJ-12** — **Given** any signed-in page, **When** it has loaded, **Then** the browser's title names it ("Projects · Base", a project's name, "Profile · Base" and so on) and keeps that name, and the page holds one title, never a second one left from an earlier page. _[Q1/SHARED-3, Q2/SHARED-1, Q2/OK-1]_
13. **PROJ-13** — **Given** an address Base does not have, or a project that is not on the platform, **When** it opens, **Then** Base says so on its own page, under its own title, with a way back to the projects. _[Q1/SHARED-4, Q2/OK-2]_
14. **PROJ-14** — **Given** a desktop width with the sidebar open, **When** a page with a header loads, **Then** the header's icon or title starts on the same line as the top bar's first control. _[Q1/SHARED-5]_
15. **PROJ-15** — **Given** two projects, **When** the builder sends a request to the older one, **Then** it moves to the top of the list.
16. **PROJ-16** — **Given** a project whose owner's records Base can't read, **When** a builder opens the list, **Then** every other project is listed as usual, and that owner's projects say why in Base's words, never an empty or failed list.
17. **PROJ-17** — **Given** a change to a project that another write undid on the platform, **When** Base reads it back a few seconds later, **Then** it writes the change again, and the builder sees nothing go wrong.
18. **PROJ-18** — **Given** a change the platform keeps undoing, **When** Base has written it again three times, **Then** the project says the change wasn't kept, in Base's words.

---

### User Story 4 - Check a version at every size and page (Priority: P4)

The builder looks at a version the way its users will: at desktop, tablet and phone widths, on any
of its pages, reloaded, or on its own in a new tab, signed in as a user of the platform.

**Why this priority**: the default preview is enough to judge most changes; these controls make
checking thorough.

**Independent Test**: with a ready version of a two-page app, switch widths, open the second page,
refresh, open the version in a new tab, and sign in to it from the preview.

**Acceptance Scenarios**:

1. **PREV-01** — **Given** a ready version, **When** the builder picks desktop, tablet or phone, **Then** the preview redraws at that width, and the picked width is marked as current.
2. **PREV-02** — **Given** a version with several pages, **When** the builder picks one of the version's pages or types a path, **Then** the preview opens that page.
3. **PREV-03** — **Given** a page open in the preview, **When** the builder refreshes, **Then** the same page of the same version reloads.
4. **PREV-04** — **Given** a ready version, **When** the builder opens it in a new tab, **Then** it opens at the project's preview address, and wherever Base shows that address it says that anyone with it can open it.
5. **PREV-05** — **Given** an app with sign-in, **When** the builder signs in to it from the preview, **Then** the version opens in its own tab, where sign-in works and comes back signed in. _[Q1/OK-7]_
6. **PREV-06** — **Given** a version being prepared, **When** a step of its preparation can't reach the platform, **Then** the preview says the version isn't ready yet and why, in Base's words, with Try again, which prepares it again; a refusal the platform gave only as a code is worded too.
7. **PREV-07** — **Given** a project whose first version is being prepared, **When** its page shows, **Then** the preview shows the wait where the version will be, never "No version yet", and the version replaces it once ready.

---

### User Story 5 - Start from base.iblai.me (Priority: P5)

A visitor to base.iblai.me sees what Base does and a box to describe an app. Typing a description
and starting asks them to sign in; afterwards they land on a new project with their description
waiting, on a platform where they are an admin. Someone who is an admin of no platform learns how
to get one.

**Why this priority**: it brings people in, but a builder who is already signed in loses nothing
without it.

**Independent Test**: signed out, type a description at base.iblai.me, sign in with a throwaway
platform admin's account, and find the description waiting in a new project.

**Acceptance Scenarios**:

1. **START-01** — **Given** a signed-out visitor at base.iblai.me, **When** the page loads, **Then** it says what Base does and offers a box to describe an app, under its own page title. _[Q1/OK-1]_
2. **START-02** — **Given** a signed-out visitor who typed a description, **When** they start and finish sign-in in the same tab, **Then** they land on a new project with that description waiting, started with one action.
3. **START-03** — **Given** a signed-in user who is an admin of more than one platform, **When** they arrive with a description, **Then** Base asks which platform to build on before creating the project, and never offers `main`.
4. **START-04** — **Given** a signed-in user who is an admin of no platform other than `main`, **When** they arrive, **Then** Base explains that building needs a platform where they are an admin and offers to create one on the free plan, asking them to use their sign-in email at checkout; nothing is built on `main`.
5. **START-05** — **Given** a signed-out visitor who started with a description and came back without signing in, **When** base.iblai.me loads, **Then** the box holds that description, so nothing is built from text they cannot see. _[Q1/LAND-1]_
6. **START-06** — **Given** a signed-in admin of a platform whose browser kept no list of their platforms, as a sign-in leaves it, **When** they go from base.iblai.me to `/start`, **Then** Base reads their platforms from the platform and goes on as START-03 or to their one platform, never offering to create one.
7. **START-07** — **Given** a signed-in user at `/start`, **When** the platform doesn't answer the list of their platforms, **Then** Base names the failure in its own words with Try again and offers no platform to create, and once the platform answers, Try again goes on from the list it reads.

---

### Edge Cases

- A request asks for something the agent cannot build on the platform (a native phone app, say): the agent says in the chat what it cannot do, and builds what it can.
- A request asks the agent to change the platform itself (add a user, create an agent, change a setting): the agent says it builds only the app, and where on the platform the builder can do it (FR-029).
- A project's files grow past what the platform carries from one request to the next: the request stops with that reason, and the last ready version stays (see Waiting on the Platform).
- A version's preview takes longer than 15 minutes to prepare: it is marked failed with that reason and can be tried again.
- The platform has turned off something Base needs (agents' machines, hosting, credits): Base says which, in its own words, before the first request fails on it.
- The builder loses admin rights while working: the platform refuses the next action and Base says why.
- The same project is open in two tabs: both show the request in progress, and only one request runs at a time (BUILD-12).
- Two of a builder's records are written at the same moment, from two tabs or two browsers: both are kept. The platform merges writes to a builder's records without a lock, so one can undo the other: Base's writes in one browser take turns, and Base reads each record back a few seconds after writing it and writes it again if it was undone (PROJ-09, PROJ-17); one still undone after three tries is named on its project (PROJ-18).
- The connection drops while the agent works: Base says so with a retry, and on reconnecting shows the request as it stands.
- The chat goes back to idle by itself, with no new reply (its connection renewed, its session replaced): Base makes no version of it (BUILD-27).
- The agent changes the app and hands nothing over: Base takes the version from the reply the platform saved, or asks the agent once for the hand-over; when the platform saved nothing of the request, its changes may be lost, so Base asks for nothing and says so (BUILD-29–31).
- A step of a version's preparation can't reach the platform: the version stays on its way, and the preview says so with Try again (PREV-06); opening the project again prepares it too.
- The page is reloaded while a version is being prepared: the preview shows the last ready version and still marks the newer one as on its way.
- The agent's machine was not available for a request: the request ends without a version, and Base says the agent could not build this time, with a retry.
- An app's source grows past 5 MB: that version fails with this reason (see Waiting on the Platform).
- A visitor finishes sign-in from the emailed link, which opens a new tab: the description box there is empty, and Base says the description stayed in the first tab.

## Requirements *(mandatory)*

### Functional Requirements

**Building**

- **FR-001**: Base MUST let an admin of a platform start a project by describing an app in plain words; the project is named after the description.
- **FR-002**: Base MUST run each request through its agent on the builder's platform, one request at a time per project, with any number of a builder's projects building at once, and show the agent's work in the chat as it happens: what it reads, writes and runs.
- **FR-003**: While the agent works, Base MUST show how long it has worked and the platform's credit balance; before a builder's first request on a platform, Base MUST say that building uses the platform's credits.
- **FR-004**: Each finished request that changed the app MUST become the project's next version, numbered in order, with the agent's account of what it built and the list of files it changed ("and other files" when a command changed files it does not name). One the agent didn't hand over MUST be recovered or asked for as in BUILD-29–31.
- **FR-005**: Base MUST prepare every version at the project's preview address and show it in the preview once ready, keeping the last ready version in view until then.
- **FR-006**: A version whose app fails to build MUST be marked failed, with the reason in plain words and one action that asks the agent to fix that error.
- **FR-007**: Base MUST let the builder stop the agent; the request ends at the agent's next step without a new version, and Base shows it stopping until then.
- **FR-008**: Base MUST ask before the builder leaves a project, or closes the page, while the agent is working or a typed request is unsent.
- **FR-009**: Base MUST check that a description is not empty and within the platform's length before starting, naming the problem beside the box.
- **FR-010**: The first request on a platform where Base has never run MUST set up what Base needs there (its agent) and check that the agent's machine works there, saying it is doing so; a platform without working agent machines is told building is not available there, before any request.
- **FR-011**: When the platform refuses a request for credits, Base MUST say so and show how to add credits; ready versions are never lost.
- **FR-012**: Apps Base builds MUST be built on the builder's platform, taking their sign-in, agents, users and data from it. Every project, a plain website included, starts as an ibl.ai app: its pages can be public, and sign-in, agents and users are there for the pages that need them. A built app holds no platform token: its first-run and admin pages act with the signed-in admin's own session.
- **FR-029**: The agent MUST change nothing on the builder's platform beyond the project's own app and its deploys; what the app needs there, such as its agent or settings, the builder sets up in the built app's own first-run screen.
- **FR-030**: Base MUST stop a request after 15 minutes of agent time, as in FR-007, keeping the versions already ready, and the chat MUST offer to continue with a new request.
- **FR-031**: When a description leaves big choices open, the agent MUST build its best guess without asking first, and say in the chat what it assumed.

**Preview**

- **FR-013**: The preview MUST switch between desktop, tablet and phone widths, open any of the version's pages or a typed path, refresh, and open the version in a new tab at its preview address.
- **FR-014**: Signing in to a built app MUST work at its preview address in its own tab, and the preview MUST send a sign-in there.
- **FR-015**: A project's preview address MUST be reachable by anyone who has it, and Base MUST say so wherever it shows the address; whatever sits behind the app's own sign-in stays guarded by the platform.

**Publishing**

- **FR-016**: Base MUST let an admin publish a ready version to the app's own address on ibl.ai hosting; the first publish asks for the address, suggests one from the project's name, and checks it against the platform's rules before sending.
- **FR-017**: Base MUST show when the live app is behind the newest ready version, and publish the changes to the same address.
- **FR-018**: Base MUST let an admin take a published app down after confirming, asked the same way everywhere it is offered; the address is freed, and the project and its versions stay.
- **FR-019**: Base MUST start no second publish of a project while one is in progress, and say so.
- **FR-020**: A failed publish MUST be named, with a retry; the address keeps serving what it served before.

**Projects and platforms**

- **FR-021**: Base MUST list every project on the platform in the URL, most recently worked on first (by its last request), each with its name, latest version and when, and state (building, ready, failed, published, changes not published), and open any of them; a long list pages or says what it left out. A project whose owner's records can't be read says why without failing the rest of the list.
- **FR-022**: Every page and request MUST be scoped to the platform in the URL; a builder who is an admin of several platforms switches between them, and nothing is built on `main`.
- **FR-023**: Only admins of the platform see its projects, and only the admin who started a project sends requests to it, publishes it and takes it down; the platform refuses everyone else. Base tells a member that building there needs an admin, and shows another admin the project read-only with who can continue it.
- **FR-024**: A signed-out visitor MUST see what Base does and a description box; a description typed before sign-in MUST be waiting in a new project when sign-in finishes in the same tab, started with one action.
- **FR-025**: A user who is an admin of no platform other than `main` MUST be told that building needs a platform of their own, and offered one on the free plan with a reminder to use their sign-in email at checkout. Whether they are is the platform's answer when they arrive, never a list the browser kept (START-06).
- **FR-026**: Everything Base shows MUST hold after a reload: projects, versions, chats, publish state and work in progress come from the platform, never from the browser.

**Everywhere**

- **FR-027**: Every failure (a request, a version, a publish, a list) MUST be named in Base's words with what to do next; Base never shows a success the platform has not confirmed.
- **FR-028**: Base MUST work at 412 px, with chat and preview as two views and nothing scrolling sideways, and by keyboard and screen reader, with every control named by its visible text and every page under its own title.

### Key Entities

- **Platform**: an ibl.ai platform, which is a Base workspace. Its admins are its builders; it holds their projects, Base's agent there, and the credits their work spends.
- **Project**: an app being built: its name, the description it started from, who started it and when, its chat, its versions, its preview address and, once published, its live address.
- **Version**: what one finished request produced: its number, when, the agent's account of it, the files it changed, and whether its preview is being prepared, ready or failed (with the reason).
- **Request**: one turn of the agent on a project: the builder's message, the agent's visible work, how long it ran, and how it ended (finished, stopped, stopped at the time limit, failed, refused for credits).
- **Published app**: a project's live address and the version it serves, until taken down.

### Waiting on the Platform

- **A live preview** — the platform cannot show an app while its agent builds it: the agent's machine starts fresh every turn and nobody can reach it. Base prepares each finished version at the project's preview address instead, a few minutes after the agent finishes.
- **A workspace per project** — the platform carries a project's files from one request to the next only up to a limit, and reinstalls the agent's tools every time. A request that outgrows the limit stops with that reason, and every request takes longer than a lasting workspace would.
- **Publishing by members** — the platform publishes only for its admins, so Base is for admins; a member is told that building there needs an admin.
- **Taking an app down while keeping its address** — taking an app down frees its address, and publishing again asks for one.
- **A machine that can build the app** — the agent's machine is too small to install and build an app, so a version's first check is its build on hosting; a version that fails there shows the build's own last lines (BUILD-09).
- **What one request cost** — the platform charges for the agent's machine and model use but reports neither per request nor per project; Base shows how long the agent worked and the platform's balance.
- **Stopping at once** — the platform stops a request only between the agent's steps, so a running command finishes first (up to ten minutes); Base shows the request stopping until then.
- **Working on another admin's project** — the platform lets only a chat's own user continue it; other admins see the project read-only.
- **Publishing without a rebuild** — publishing builds the version again at the app's address (minutes), and is charged as its own deploy where the platform sets a price.
- **Larger apps** — the platform keeps a file the agent hands over private only up to 5 MB; a version whose source is larger fails with that reason.
- **A draft that survives sign-in in another tab** — the platform holds nothing for a signed-out visitor, so a description is lost when sign-in finishes in a new tab.
- **Starting a request by itself** — the platform's chat sends a file only from its own message box, so a new project opens with the description waiting there and the builder sends it once.
- **Files the agent can change** — the platform writes the agent's new and kept files as an owner its commands are not, so each request first rebuilds the app as the agent's own, and the agent rewrites rather than edits a file it created in the same request.
- **A platform for the signed-in account** — the platform's free-plan checkout takes no email, so the new platform goes to whatever address is typed there; Base asks for the sign-in email.
- **Accessible SDK pages** — the SDK's own pages fail axe inside its components (unnamed icon buttons on Account, notification rows with ARIA they may not carry and a second `main` and `banner`, an invalid tab id and a chart that cannot take focus on Analytics, low-contrast tabs), several have no level-1 heading, and the chat titles its agent as a second one. Base shows those pages as the SDK draws them and restyles nothing inside them. _[Q1/SHARED-7]_ _[Q1/SHARED-8]_
- **A credit account read that fits the platform** — the SDK asks every platform for a credit account, and one that has none answers 400; nothing on the page changes, and the console carries the error. _[Q1/SHARED-9]_

### Follow-ups Outside This Feature

Later Base features, in this order:

1. **Versions and revert** — go back to an earlier version and see what each one changed.
2. **Point-and-describe edits** — select something in the preview and say what to change.
3. **A code view** — read the app's files.
4. **Databases and the rest of an app's backend** — data, storage and server logic the agent sets up.
5. **GitHub sync** — keep a project's files in a repository.
6. **Templates and remix** — start a project from an existing app.

Outside Base:

- **Secondary text that passes AA** — the brand's Text Secondary (#717985), which Base and the SDK use for secondary text, is 4.39:1 on white; the fix belongs in the base repo's `BRAND.md` and the SDK's theme, so every app gets it. Base keeps the house colour until then. _[Q1/SHARED-6]_

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: For a one-to-three-page app, a builder new to Base sees the first version in the preview within 10 minutes of starting it, 9 times in 10.
- **SC-002**: After the agent finishes a change, the new version is in the preview within 5 minutes, 9 times in 10.
- **SC-003**: A ready version published to a free address is live there, with its sign-in working, within 5 minutes, 9 times in 10.
- **SC-004**: Every failure journey (BUILD-07 to BUILD-09, BUILD-13, PUB-02, PUB-03, PUB-07, PUB-08, PROJ-07) ends with a named reason and a next step, and none shows a success the platform did not confirm.
- **SC-005**: After each request, the credit balance Base shows equals the platform's own figure for that platform.
- **SC-006**: A description typed before sign-in reaches the new project unchanged whenever sign-in finishes in the same tab.
- **SC-007**: The whole loop, describe → version → publish, can be done on a 412 px phone by touch alone.
- **SC-008**: No request runs past 15 minutes of agent time plus the step it is in, unless the builder chose to continue it.

## Assumptions

- Builders are admins of the platform they build on. Admin mode and User mode do not change building; Admin mode only shows the platform's admin area that comes with the starter.
- Base keeps nothing of its own: projects, versions, chats and publish state live on the platform (constitution I and IX). Which existing endpoints hold each is settled in planning; what none can hold goes under Waiting on the Platform.
- The platform checks credits when a request starts and never stops one midway; who pays (the platform's owner or the builder) is the platform's own billing rule.
- Sign-in to a built app needs nothing registered: the platform's sign-in accepts any address, and a hosted address signs visitors in to the platform that owns it.
- When the page closes, the platform ends the request at its next step without a version, so leaving asks first (BUILD-11).
- Base's agent works on a platform only if the platform runs agents' machines; Base checks this when it sets itself up there (BUILD-05).
- A project's preview address and its published address differ, and each stays the same for the project's life.
- The preview shows the latest ready version only; earlier versions stay listed in the chat but cannot be previewed until the versions-and-revert feature.
- Until the backend feature, a built app keeps its data the way ibl.ai apps do, in the platform's per-user and per-platform settings.
- Base is English only (constitution VIII); the description's length limit is the platform's.
- Not in this feature and not yet ordered: custom domains, renaming or deleting a project, attachments in a description, and several builders writing to one project at once beyond taking turns (BUILD-12).
