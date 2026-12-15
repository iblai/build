# Feature Specification: Switching Platforms and Running Out of Credits, the SDK's Latest Way

**Feature Branch**: `008-platform-switch-and-credits`

**Created**: 2026-12-09

**Status**: Draft

**Input**: User description: "update the recruit revamp, sis revamp, crm revamp and base spa plan using spec kit to use latest new tenant switcher and credit exhaustion popup" — for Base: a new feature, not an amendment of an earlier spec.

## Clarifications

### Session 2026-12-09

Clarify first ran without the maintainer, taking defaults recorded here and under Assumptions;
the maintainer then answered four questions (marked "maintainer"). The last two forks (FR-009,
FR-018) were answered on 2026-12-10, below.

- Q: Where does a builder land after choosing another platform in the sign-in service's chooser? → A (default): that platform's Home, in the same tab — never `/start` and never the page they left, because that page belongs to the other platform.
- Q: What does an admin get when credits run out? → A (default, the decision being made for vibe-starter): the plan picker on the page in change mode, with Add One-Time Credits leading to Billing; Billing directly only when billing is off or the platform's billing can't be read.
- Q: Who sees the profile menu's platform row (the one that opens the platform's settings)? → A (default): an admin in Admin mode only; members and admins in User mode see the Organizations item alone.
- Q: What does an admin in User mode get when credits run out? → A (maintainer): the same change-mode picker; "Add One-Time Credits" turns Admin mode on, then opens Billing.
- Q: Who sees the Organizations entry in the profile menu? → A (maintainer): everyone, as the SDK ships it.
- Q: What do other open tabs do after a switch? → A (maintainer): follow to the new platform's Home as soon as the sign-in finishes; a tab with unsaved changes or a running request stays and shows "You switched to {platform} in another tab." with a Go button, and follows once idle. A write from a held tab that the old platform refuses fails loudly.
- Q: What does a free-trial user on the shared platform, or a refusal carrying a plan list, get? → A (maintainer): the SDK's four-card "Choose Your Plan" picker, never a checkout of Base's own.

### Session 2026-12-10

- Q: When the builder chat refuses a request for credits, does the admin's picker open by itself? → A (maintainer): yes, at once, as every other refusal does; the status line and its Add credits stay.
- Q: Which SDK does Base run? → A (maintainer): `@iblai/iblai-js` 3.6.0, the vibe-starter's pin, bumped as part of this feature (not the latest 4.2.3).
- Q: Should Base's credits handler and its other-tab follower match the vibe-starter's in iblai/base#323 (open), written after this spec was planned? → A (maintainer): yes, now.

### Session 2026-12-11

- Q: Base's Billing page shows the SDK's account panel, whose Billing tab can't be given a checkout return through the sign-in page: keep the panel, or mount the Billing tab itself? → A (maintainer): mount the SDK's `BillingTab` with the sign-in return, as Settings' credit limits does (FR-016).
- Q: Below 768 px an admin has no Admin mode switch, so no User mode on a phone: leave it, or put the switch in the phone's sidebar sheet? → A (maintainer): in the sidebar sheet, phones only (CRED-07, SC-006).
- Q: The platform answers a dead session 403 "Invalid token." on most reads, the status it gives a refusal, so Base never signs in again: port iblai/base#323's session check? → A (maintainer): yes (FR-020, User Story 6).

### Session 2026-12-15

- Q: When the platform doesn't answer the list of the builder's platforms, the SDK's platform provider (web-utils 3.2.0) asks to join the platform and, refused, signs the builder out: guard in Base, or wait on the SDK? → A (maintainer): guard in Base, as the SIS does: read the list before the SDK's provider opens the platform, and name a failure with Try again (FR-021, SESSION-04). _[Q2/SESSION-1]_

### Session 2026-12-16

- Q: A tab that is still loading when a switch finishes in another tab doesn't follow it (the follower mounts with the platform's page), then opens the old platform and saves it back as the session's: fix in Base now, or record it as a known edge? → A (maintainer): fix in Base now (FR-005, SWITCH-14). _[Q3/SWITCH-1]_

## What Base Has Today

Base already does most of this; this feature closes the gap to the SDK's latest behaviour.

- **Switching**: the profile menu's **Organizations** item already opens the sign-in service's
  chooser through the SDK's default (a named tab on the web, in place in the desktop app). When the
  chooser finishes, the tab goes through sign-in completion, which sends any path naming the old
  platform to `/start`. `/start` then shows the platform list again, or goes straight to the one
  platform the builder administers, which may not be the one they chose. Other open Base tabs keep
  the old platform in their address while their session is the new platform's.
- **Credits**: the page-wide credits handler is the vibe-starter's, unchanged: a member gets the
  "run out of credits" notice, a 402 carrying a pricing table the plan picker, and an admin is sent
  to the Billing page. The builder chat ends a refused request with its own line and an Add credits
  link to Billing (BUILD-07). Publishing and preview deploys that are refused for credits show
  "This platform is out of credits." and nothing else.
- **Sessions**: a stored session past its expiry, or a 401 on one of the SDK's reads, sends the
  builder to sign in again; Base's own calls only name a 401 "signed out". The platform answers a
  session it no longer accepts (revoked, or ended before its stored expiry) 403 "Invalid token." on
  most reads, though, the status it gives a refusal, so the builder stays on "You don’t have
  permission to do that" until they sign out and in again.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Choosing another platform lands on that platform (Priority: P1)

A builder who belongs to several platforms opens the profile menu, chooses Organizations, and picks
another platform in the chooser. Base opens that platform's Home in the tab they started from, with
its name and logo, its projects and its credits. It doesn't ask them to choose again, and it doesn't
take them to a platform they didn't pick.

**Why this priority**: it is the switch the SDK now ships. Without it a choice made in the chooser
is lost or replaced, which is the main thing the "latest tenant switcher" changes for Base.

**Independent Test**: as an admin of two platforms, choose the second in the chooser; the first tab
shows the second platform's Home, its name in the top bar and its projects.

**Acceptance Scenarios**:

1. **SWITCH-01** — **Given** an admin of platforms A and B on A's Home, **When** they choose Organizations in the profile menu, **Then** the sign-in service's platform chooser opens in a new tab and Base stays where it was. _[Q1/OK-1, Q3/OK-3]_
2. **SWITCH-02** — **Given** the chooser from SWITCH-01, **When** they pick B, **Then** the chooser closes and the tab they started from shows B's Home, with B's name in the top bar and only B's projects, without the platform list in between.
3. **SWITCH-03** — **Given** the chooser was opened from a project page on A, **When** they pick B, **Then** they land on B's Home, not on A's project or a "not found".
4. **SWITCH-04** — **Given** a member (not an admin) of B, **When** they pick B in the chooser, **Then** they land on B, where Base says building there needs an admin (PROJ-06).
5. **SWITCH-05** — **Given** the chooser is open, **When** they pick ibl.ai's shared platform, **Then** they land on Base's "doesn’t build on this platform" page with its way back to their own platforms (PROJ-10). _[Q3/OK-4]_
6. **SWITCH-06** — **Given** the chooser is open, **When** they close it without picking, **Then** Base is unchanged: same platform, same page, still signed in. _[Q1/OK-2, Q3/OK-3]_
7. **SWITCH-07** — **Given** a builder signing in from the landing page with a description (no platform switch), **When** sign-in completes, **Then** the description still reaches a new project as before (START-02 to START-04); only a switch lands on the chosen Home.
8. **SWITCH-08** — **Given** a 412 px wide phone, **When** a builder opens the profile menu, **Then** Organizations is reachable by touch and the switch lands as in SWITCH-02. _[Q1/OK-1]_

---

### User Story 2 - An admin who runs out of credits can pay on the spot (Priority: P1)

An admin whose platform runs out of credits sees the plan picker on the page they are on, with
their current plan marked. They can change plan there, or choose Add One-Time Credits to go to Billing.
They aren't moved away from their work unless they ask to be.

**Why this priority**: it is the credit exhaustion popup the SDK now ships, and Base's builders are
admins, so it is what nearly every Base user sees when credits run out.

**Independent Test**: as an admin, cause an out-of-credits refusal on any page; the plan picker
opens on that page with the current plan marked, and Add One-Time Credits opens Billing.

**Acceptance Scenarios**:

1. **CRED-01** — **Given** an admin in Admin mode on any signed-in page, **When** the platform refuses a request for credits, **Then** a short notice says so and the plan picker opens on that page, titled for changing the plan, with the platform's current plan marked "Current Plan". _[Q1/OK-3]_
2. **CRED-02** — **Given** the picker from CRED-01, **When** the admin chooses Add One-Time Credits, **Then** the picker closes and the platform's Billing page opens. _[Q1/OK-4]_
3. **CRED-03** — **Given** the picker from CRED-01, **When** the admin changes plan and the platform accepts it, **Then** the plan and balance Base shows (the top bar's balance, the project's balance) show the new values without a reload.
4. **CRED-04** — **Given** the picker from CRED-01, **When** the admin closes it, **Then** they are on the same page with nothing lost, and the next refusal opens it again.
5. **CRED-05** — **Given** a deployment where billing is turned off, **When** an admin is refused for credits, **Then** they go to the Billing page, as today.
6. **CRED-06** — **Given** a platform whose billing can't be read (the platform answers that it has no credit account, or the read fails), **When** an admin is refused for credits, **Then** they go to the Billing page, which says what the platform allows; the picker never shows a plan it can't confirm. _[Q1/OK-5]_
7. **CRED-07** — **Given** an admin in User mode, **When** they are refused for credits, **Then** the same change-mode picker opens as in CRED-01, and Add One-Time Credits turns Admin mode on, then opens Billing. _[Q1/OK-4]_
8. **CRED-08** — **Given** one refusal that reaches Base twice within a second, **When** it is handled, **Then** one notice and one picker show, not two.
9. **CRED-09** — **Given** a 412 px wide phone, **When** the picker opens, **Then** every plan, Add One-Time Credits and Close are reachable by touch and nothing scrolls sideways. _[Q1/OK-6]_
10. **CRED-17** — **Given** a platform whose billing is off, so the SDK offers it no Billing tab, **When** an admin reaches Base's Billing page, from a refusal or Add One-Time Credits, **Then** the page says billing is off on this platform, not the platform's other settings under the Billing title. _[Q1/CRED-1]_
11. **CRED-19** — **Given** an admin on a platform whose billing is on, **When** they open the plan picker from the top bar's balance, the Billing page or Members' credit limits, **Then** the picker asks the platform for its plans with a return through the sign-in page, never Base's own address, which the platform refuses on Base's own domain (FR-016).

---

### User Story 3 - Refusals in the builder, publishing and previews take the same path (Priority: P2)

The builder chat, publishing and preview deploys are where Base spends credits. When one of them is
refused for credits, the admin gets the same next step as anywhere else in Base, and the project
still says what happened in its own words.

**Why this priority**: these are Base's own refusals; today they only name the problem or link
away, so the popup the SDK ships would never appear where credits are actually spent.

**Independent Test**: as the project's owner, send a request, publish, or deploy a preview on a
platform that refuses it for credits; the line in the project says so and the admin's next step
from User Story 2 follows.

**Acceptance Scenarios**:

1. **CRED-10** — **Given** a builder whose request is refused for credits, **When** the refusal arrives, **Then** the request ends as "refused for credits", every ready version stays, the project's status line says the credits ran out, and the admin's next step from CRED-01 follows as FR-009 decides.
2. **CRED-11** — **Given** an admin publishing or taking a version live, **When** hosting is refused for credits, **Then** the publish dialog says the platform is out of credits and the admin's next step from CRED-01 follows.
3. **CRED-12** — **Given** a preview deploy refused for credits, **When** the project shows it, **Then** the version says the platform is out of credits, it can be retried, and the admin's next step from CRED-01 follows.

---

### User Story 4 - Other open Base tabs follow the switch (Priority: P2)

A builder with Base open in two tabs switches platform in one. The other tab moves to the new
platform's Home on its own instead of staying on the old platform with the new platform's session,
and nobody is signed out or switched back.

**Why this priority**: the session is shared by every tab, so a tab left on the old platform
works with the wrong session; the CRM revamp hit this and fixed it the same way.

**Independent Test**: open Base on platform A in two tabs; switch to B in the first; the second
shows B's Home within a few seconds, and the first stays on B.

**Acceptance Scenarios**:

1. **SWITCH-09** — **Given** two Base tabs on platform A, **When** a switch to B finishes in one, **Then** the other shows B's Home within 5 seconds, still signed in. _[Q3/OK-5]_
2. **SWITCH-10** — **Given** SWITCH-09, **When** both tabs have settled, **Then** both stay on B: neither switches back to A nor asks to sign in again.
3. **SWITCH-11** — **Given** a second tab on A where a request is running or a message is unsent, **When** a switch to B finishes in another tab, **Then** that tab stays on A and shows "You switched to B in another tab." with a Go button; Go takes it to B's Home, and once the request ends and nothing is unsent it follows to B's Home by itself.
4. **SWITCH-12** — **Given** a second tab, **When** another tab only refreshes its session on the same platform, **Then** the second tab stays where it is.
5. **SWITCH-13** — **Given** a tab held on A by SWITCH-11, **When** one of its writes is refused by the platform, **Then** the project says what was refused in its own words, nothing is shown as saved, and the switch line stays.
6. **SWITCH-14** — **Given** a second tab on A that is still loading (its loading screen, no page up yet), **When** a switch to B finishes in another tab, **Then** it goes to B's Home too, and once its own reads answer, the session is still B's: it never opens A or saves A back as the session's platform. _[Q3/SWITCH-1]_

---

### User Story 5 - Members and free-trial users keep the SDK's own next step (Priority: P3)

Members never see the admin's picker. A member is told their organization has run out of credits
and can contact an admin; a refusal that carries a plan list, or a member of a platform that sells
its plans, gets the plan picker; someone whose only platform is ibl.ai's shared one is never in a
Base platform and is offered their own free platform from `/start`.

**Why this priority**: this already works (M6, M7, START-04); the feature must not break it while
changing the admin's path.

**Independent Test**: as a member, cause a refusal: the contact-your-admin notice opens; with a plan
list in the refusal, the plan picker opens instead.

**Acceptance Scenarios**:

1. **CRED-13** — **Given** a member on any signed-in page, **When** they are refused for credits, **Then** the notice says their organization has run out of credits, with Contact Now, and no plan picker or Billing link shows. _[Q1/OK-7]_
2. **CRED-14** — **Given** a member whose refusal carries a plan list, **When** it arrives, **Then** the SDK's four-card plan picker ("Choose Your Plan") opens, without a current plan marked, and no checkout of Base's own opens.
3. **CRED-15** — **Given** a member of a platform that sells its plans to its members, **When** they are refused for credits, **Then** the plan picker opens.
4. **CRED-16** — **Given** someone whose only platform is ibl.ai's shared one, **When** they sign in to Base, **Then** `/start` offers to create their own platform for free (START-04) and no Base platform page or credits notice shows.
5. **CRED-18** — **Given** the member's notice from CRED-13, **When** they choose Contact Now, **Then** a mail opens addressed to the platform's support address, or to Base's own when the platform names none, never to no one. _[Q1/CRED-2]_

---

### User Story 6 - A session that ended signs in again (Priority: P2)

A builder whose session the platform no longer accepts is sent to sign in again and comes back to
the page they were on, instead of being told they don't have permission. A builder whose session is
live and who is refused still sees the refusal.

**Why this priority**: the platform answers a dead session 403 "Invalid token." on most reads, the
same status as a refusal (iblai-platform#3111), so today Base strands the builder on a permission
error; the vibe-starter (iblai/base#323), the CRM and the SIS already tell the two apart.

**Independent Test**: with the platform answering a read 403 "Invalid token." and the session check
401, open a Base page; the tab goes to the sign-in service with that page as its return.

**Acceptance Scenarios**:

1. **SESSION-01** — **Given** a builder whose session ended, **When** they open a Base page, **Then** Base sends them to sign in again with that page as the return, and no permission error shows on the way. _[Q2/OK-1]_
2. **SESSION-02** — **Given** a builder on a Base page whose session ends while they use it, **When** one of Base's own calls is refused, **Then** they are sent to sign in again, back to the page they were on. _[Q2/OK-1, Q3/OK-1]_
3. **SESSION-03** — **Given** a builder whose session is live, **When** the platform refuses one of Base's calls 403, **Then** Base names the refusal in its own words, as before, and nobody is sent to sign in. _[Q2/OK-2, Q3/OK-2]_
4. **SESSION-04** — **Given** a builder whose session is live, **When** the platform doesn't answer the list of their platforms, **Then** Base names the failure in its own words with Try again, nobody is signed out and no join is asked, and once the platform answers, Try again opens the page under its own title. _[Q2/SESSION-1, Q3/SESSION-1]_

### Edge Cases

- The chooser tab is blocked by the browser: the chooser opens in place in the same tab, and the switch lands as in SWITCH-02.
- The desktop app: the chooser opens in place, and the switch lands on the chosen Home in the same window.
- Base inside another page's frame: the chooser's address is handed to the host page, Base doesn't navigate, and Base shows nothing broken.
- The builder picks the platform they are already on: they land on its Home, still signed in.
- A switch finishes while the plan picker is open in another tab: that tab follows to the new platform's Home and the picker closes with the page.
- A refusal arrives before the page's shell has mounted (right after a page load): it is not lost silently; the shell shows the next step once mounted, or the refusal's own line in the project says so.
- The plan change is refused by the platform: the picker says so in its own words and stays open.
- The desktop build on Apple devices that may not sell in-app: the SDK's restriction notice shows instead of the picker (unchanged).
- A refusal that isn't about credits (an item paywall's 402): it is never shown as out of credits.
- A tab held by SWITCH-11 still sends writes for platform A on the session now holding platform B: any the platform refuses fail loudly (SWITCH-13); none is retried on B.
- A switch finishes while another tab shows a loading screen, or a platform Base refuses: that tab follows at once, since no page of it can hold work (SWITCH-14). _[Q3/SWITCH-1]_
- A tab that starts to run only after the switch finished (opened, reloaded, or restored by the browser on A's address) opens A like any address of A, and the session becomes A's again: the address decides, and the other tabs are not told.
- The session check itself gets no answer within 10 seconds, or answers anything but 401: the refusal stands as it came, named in Base's words; nobody is sent to sign in on a guess.
- The list of the builder's platforms doesn't load (a 5xx, the platform's rate limit, no answer), on a page load or while a page is open: Base names it with Try again and the builder stays signed in (SESSION-04); a list that loads without the platform is still refused as before (PROJ-10).

## Requirements *(mandatory)*

### Functional Requirements

**Switching platforms**

- **FR-001**: The profile menu MUST offer Organizations to every signed-in user, members included (the SDK's default), opening the sign-in service's platform chooser the SDK's way (a new tab on the web, in place in the desktop app, handed to the host inside a frame).
- **FR-002**: When the chooser finishes a switch, Base MUST land the tab that opened it on the chosen platform's Home, and MUST NOT show the platform list, the old page, or another platform in between.
- **FR-003**: A sign-in that isn't a switch MUST land as it does today (the saved page, or `/start` with the kept description).
- **FR-004**: When the chosen platform is ibl.ai's shared one or one where the user isn't an admin, Base MUST show what it shows today for that platform (PROJ-06, PROJ-10), not a sign-out.
- **FR-005**: Every other open Base tab MUST follow a finished switch to the new platform's Home as soon as its sign-in finishes (within 5 seconds), except a tab held by FR-014, and MUST NOT follow a session refresh on the same platform. A tab with no page up yet (still loading, or on a platform Base refuses) holds no work, so it MUST follow at once (SWITCH-14). _[Q3/SWITCH-1]_
- **FR-006**: After a switch, no tab MAY switch the session back to the old platform on its own or sign the user out.
- **FR-007**: The profile menu's platform row (which opens the platform's settings) MUST show only to an admin in Admin mode.

**Running out of credits**

- **FR-008**: When an admin is refused for credits, Base MUST show the SDK's plan picker on the current page in change mode: the platform's current plan marked, none marked while the platform is on ibl.ai's free trial on the shared platform; after a plan change it MUST refresh the platform's billing; Add One-Time Credits MUST close it and open the platform's Billing page.
- **FR-009**: When the builder chat refuses a request for credits, Base MUST end the request as "refused for credits" and keep the status line, and the admin's next step MUST follow at once, as for every other refusal; the status line's Add credits MUST open it again.
- **FR-010**: Refusals for credits from publishing, taking down and preview deploys MUST take the admin's next step from FR-008 as well as naming the refusal in the project.
- **FR-011**: When billing is turned off for the deployment, or the platform's billing can't be read, an admin MUST be sent to the Billing page instead of the picker.
- **FR-012**: An admin in User mode MUST get the same change-mode picker; its Add One-Time Credits MUST turn Admin mode on, then open Billing.
- **FR-013**: Members, free-trial users, members of a platform that sells plans and Apple builds MUST keep the SDK's own next step unchanged: the contact-your-admin notice, the SDK's four-card "Choose Your Plan" picker (never a checkout of Base's own), the restriction notice.
- **FR-014**: A tab where a request is running or a message is unsent, when another tab finishes a switch, MUST stay, show "You switched to {platform} in another tab." with a Go button that opens that platform's Home, and follow by itself once idle; every write it sends meanwhile that the platform refuses MUST fail loudly, named in the project's own words and never shown as saved.
- **FR-015**: One refusal MUST produce one notice and one picker, however many times it reaches Base within a second.
- **FR-016**: Every credits screen MUST take the platform's main organization from the SDK's subscription settings, never from Base's own configuration, and checkout MUST return through the sign-in page to Base.
- **FR-017**: A refusal that is not about credits (an item paywall) MUST NOT open any credits screen.

**SDK version**

- **FR-018**: Base MUST run on `@iblai/iblai-js` 3.6.0, the vibe-starter's pin, and every existing journey MUST pass on it before the switch and credits changes land.

**Copy**

- **FR-019**: Every new string MUST be in the English catalog, say "platform" (never "tenant"), and use `’` and `…`; the SDK's own picker and notices keep their shipped English.

**Sessions**

- **FR-020**: When the platform refuses one of the SDK's requests 403, or one of Base's own calls 401 or 403, Base MUST ask once whether the session has ended, with a read that answers a dead session 401, and only on that 401 send the builder to sign in again, back to the page they were on; refusals that arrive together MUST share one ask, and a refusal with a live session, or one whose check gets no answer within 10 seconds, MUST stand as it came.
- **FR-021**: Before the SDK's provider opens the platform in the address, Base MUST read the list of the builder's platforms; when that list doesn't load, on a page load or while a page is open, Base MUST name the failure in its own words with Try again, and MUST NOT sign the builder out or ask to join the platform on its strength. _[Q2/SESSION-1]_

### Key Entities

- **Platform switch**: a choice made in the sign-in service's chooser; it starts in one tab and ends when that tab receives the chosen platform's session. Base marks the tab that started it so its landing goes to the chosen Home.
- **Platform billing**: the platform's plan, whether it is on the free trial, and its balance, as the platform reports them; read to mark the current plan.
- **Credits refusal**: a refusal of a request because credits ran out, from the platform's REST calls, Base's own calls, the builder chat, or an embedded agent; it may carry a plan list.

### Waiting on the Platform

- **Add One-Time Credits in place** — the SDK doesn't offer its Add One-Time Credits dialog outside its Billing panel, so Add One-Time Credits leaves the picker for the Billing page. Base shows the Billing page meanwhile.
- **Billing on a platform without a credit account** — the platform answers "No credit account supported for this platform." for some platforms, so no current plan can be marked; Base sends the admin to Billing there (CRED-06).
- **A checkout return for the account panel's Billing tab** — the SDK's `Account` gives its Billing tab no `redirectUrl` (web-containers 2.6.0 `profile/account.js`), so that tab, in the account panel the other admin pages and the sidebar's account sheet open, asks for its plans with Base's own address, which the platform refuses on Base's own domain. Base's Billing page and Members' credit limits mount the SDK's `BillingTab` with the sign-in return meanwhile (CRED-19).
- **A 402 handed over without retries** — data-layer 2.4.0 retries a 402 on its service queries for about 31 s before calling the 402 handler (research.md R9), so an SDK query's refusal reaches the picker that late, while Base's own calls, the builder chat and an embedded agent reach it at once (SC-003). Base needs the data layer to hand a 402 over at once, as its base-query path does (`NON_RETRYABLE_STATUS_CODES`).
- **A dead session answered 401** — the platform answers a session it no longer accepts 403 "Invalid token." on most reads (iblai-platform#3111, open), so Base asks after every 403 whether the session ended (FR-020). Once the platform answers 401, Base drops the check and signs in again on the 401 alone.
- **The SDK's memory-search status, refused** — the SDK's account and memory panels ask the platform for the builder's memory-search status (`…/users/<user>/memsearch-status/`), which it answers 403 "You do not have permission to access this resource" for the admin of a new platform on the Starter plan. Nothing shows; the browser's console logs the refusal, and Base's session check (FR-020) asks once and finds the session live. Base shows the SDK's panels as they are meanwhile. _[Q3/SHARED-1]_
- **A React warning from the SDK's profile panel** — moving between Profile and Account in a development build logs "A component is changing a controlled input to be uncontrolled", from an input inside the SDK's panel (web-containers 2.6.0). Nothing shows, and a production build logs nothing. _[Q3/SHARED-2]_

### Follow-ups Outside This Feature

- **vibe-starter's credits handler** — Base's handler and follower match iblai/base#323, which is still open; if #323 changes before it merges, Base's copies follow it. Owner: the `base` repo.
- **The CRM, SIS and recruit revamps** — the same switch and picker, each in its own feature.
- **The SDK’s pages and the brand’s secondary text** — Billing shows the SDK's Billing tab under
  the house page header, so it carries two findings spec 001's QA answered: SHARED-7 (unnamed icon
  buttons in the SDK's pages, waiting on the SDK) and SHARED-6 (secondary text under AA, a
  follow-up for the brand). _[Q1/SHARED-1, Q1/SHARED-2]_

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: After picking a platform in the chooser, a builder sees that platform's Home in under 10 seconds, with no second choice, in 100% of switch journeys.
- **SC-002**: A second open idle tab shows the new platform within 5 seconds of a switch, and no journey ends signed out or back on the old platform.
- **SC-003**: An admin refused for credits sees the plan picker on the page they were on within 2 seconds, with their current plan marked, on every page Base has.
- **SC-004**: Members never see the admin's picker or a Billing link: 0 occurrences across the member journeys.
- **SC-005**: Every refusal Base can receive for credits (REST call, Base's own call, builder chat, publish, preview, embedded agent) has a journey that shows the right next step for its role.
- **SC-006**: Every journey above passes at 412 px wide as well as at desktop width.
- **SC-007**: A builder whose session ended reaches the sign-in service within 5 seconds of the first refused read, on a page load and mid-use, and a live session's refusal, or a list of their platforms that doesn't load, sends nobody to sign in or out: 0 occurrences across the journeys.

## Assumptions

- Base's builders are admins (FR-023 of spec 001), so the admin path is the one that matters most; members reach Base only to be told building needs an admin, or as viewers.
- The chooser lets someone with one platform create or join another, so Organizations shows for everyone, not only for people with several platforms.
- ibl.ai's shared platform is never a Base platform (constitution II), so the free-trial rule "no current plan on the shared platform" only applies when the SDK says a user is on it.
- An embedded agent's refusal, a REST refusal and the SDK chat's default refusal already reach the page's one credits handler; only Base's own calls and the builder chat need wiring.
- The CRM revamp's switch-following (another tab's finished sign-in, seen as a new session token, moves the tab to that platform's Home) is the reference; Base reuses its rule.
- Billing is on for Base's hosted deployment; "billing off" is a configuration Base supports, not the default.
