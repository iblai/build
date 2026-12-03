<!--
Sync Impact Report
Version change: 1.1.0 → 1.1.1 (PATCH: Principle I's storage rule clarified, approved by the
maintainer on 2026-12-02 when resolving /speckit-analyze finding D2 for feature 001)
Modified principles: I. The Platform First (one bullet and one rationale sentence: storage the
SDK manages for itself is the SDK's, and a signed-out draft may wait in sessionStorage); title
unchanged
Added sections: none
Removed sections: none
Templates: none modified (Spec Kit 1.4.5 reads the constitution at runtime)
Deferred placeholders: none
Follow-up: the workspace CLAUDE.md's exception to "i18n is not optional" names only the CRM and
SIS; Principle VIII needs it to name Base too (the maintainer writes that line).
-->

# Base Constitution

Base is an AI app builder at base.iblai.me. You describe an app or website in plain words, and an
ibl.ai agent builds it on your own ibl.ai platform while each version appears beside the chat; you
refine it by talking, then publish it to its own address. It's for anyone who wants a working app
on ibl.ai, with sign-in, agents, users and data included, without writing code.

## Core Principles

### I. The Platform First

- Every capability the platform has (sign-in, agents and chat, users and admins, per-user and
  per-organization data, memory, analytics, notifications, billing) MUST come from it through its
  ibl.ai skill: `iblai-vibe-*` with a screen, `iblai-api-*` headless.
- A need with no skill MUST go through `/iblai-vibe-api` and the matching `iblai-api-*` skill.
- Per-user data MUST live in per-user metadata and per-organization data in organization metadata
  (GET-merge-PUT). Base MUST NOT keep data in localStorage or in a database of its own.
- Storage the SDK manages for itself (its sign-in tokens and its chat-session cache) is the
  SDK's, not Base's: Base writes it only through the SDK's own hooks, and seeds the chat-session
  cache only with `useCachedSessionId`, because `<Chat>` takes no session id and otherwise reopens
  the user's latest session with the agent. A signed-out visitor's description may wait in
  `sessionStorage` for the sign-in round trip, since no user's platform data exists yet.

Rationale: the platform already holds Base's users, agents and records and guards them with its
permissions; a capability rebuilt in the app is a second copy those permissions no longer cover.
The SDK keeps its tokens and its session cache in `localStorage` whatever the app does; the rule
bans Base's own data there, not the SDK's.

### II. One Architecture, Decided Once

- Base is multi-org: a Base workspace is an ibl.ai platform, the platform is in the URL, and a
  builder's apps, hosting, databases and credits live on that platform.
- Access is members: everyone who builds signs in, and no agent is anonymous.
- Base is about users, agents and organizations.
- Changing any of these MUST be an amendment, never a code change.
- Nothing is built on the shared `main` organization.

Rationale: the shape decides sign-in, billing and who may publish. ibl.ai publishes only for a
platform's admin or a platform token, and agent VM time is billed to the chatting user's credits,
so a workspace per platform keeps each builder's apps, costs and publishing on a platform they
administer.

### III. Secrets Stay on the Server

- The Platform API Token (`IBLAI_API_KEY`) MUST be read only on the server: never `NEXT_PUBLIC_`,
  never printed, logged or committed.
- Base MUST NOT ask for a password, and MUST NOT invent an agent UUID; it asks for a real one.

Rationale: a token that reaches a browser, a log or a commit is a token anyone can use against the
platform.

### IV. It Looks Like ibl.ai

- Components MUST come from the SDK first, then shadcn/ui, then custom, in that order; SDK
  components MUST be used as shipped.
- Diverging from the ibl.ai look is a question for the maintainer, never a default.

Rationale: what "the ibl.ai look" means is the workspace's standing requirement for apps on the
SDK (`smooth notes workspace apps-built-on-the-sdk`, corrected by `smooth show b75be6bf`): the
OS's shell, its spinner alone while loading, SDK panels hosted full width with no card around
them.

### V. Done Means Tested

- Before anything is called done, Base MUST pass `/iblai-vibe-ops-test`: the build, the tests,
  `pnpm e2e:coverage` at or above 95 %, and a touch test in a real browser.

Rationale: a green build proves the code compiles, not that someone can describe an app, watch it
appear and publish it.

### VI. Every QA Finding Is Answered

- Before a release, `/speckit-qa` MUST run a QA pass over what changed, or file a report it is
  given, as `specs/<feature>/qa/Q<n>-<date>.md`.
- Each finding MUST be answered in the feature's spec and tagged `Q<n>/<ID>`: a journey whose e2e
  test fails before the fix, an entry under Waiting on the Platform or Follow-ups Outside This
  Feature, a recorded decision, or a removed feature.
- `pnpm qa:check` MUST pass.

Rationale: a finding answered only in a conversation is lost; answered in the spec, it becomes a
task through `/speckit-converge` or a recorded reason.

### VII. What a QA Pass Holds Base To

One rule per category; a QA pass checks each, and a miss is a finding (Principle VI).

- **Functional**: after a reload the platform holds what the screen showed; an endpoint that
  merges is sent the whole value; one write per intent; drafts survive or leaving asks; lists page
  or say what they left out; counts and empty states are true; data stays in this organization.
- **Data entry and validation**: input is checked against the platform's limits before it is
  sent, each problem named beside its field.
- **Permissions and security**: the UI only hides; the platform refuses what a role may not do,
  and a journey proves it with that role's account.
- **Copy / translation / leftover names**: no copy from another product and no internal names;
  every string in every shipped locale (English is the only one, Principle VIII).
- **UX**: an irreversible action asks the same way on every path; every page has its own title.
- **Accessibility**: every control is named with its visible text; nothing is hover-only; text is
  cut in whole characters.
- **Mobile**: at 412 px nothing scrolls sideways and every control is reachable by touch.
- **Platform configuration or server errors**: errors are in the app's words and the user's
  language; a feature the organization turned off says so; a failed request is named, with a
  retry.

Rationale: two QA passes judge the same things the same way only when the categories and their
rules are written down.

### VIII. One Vocabulary, in English

- Base is English only: every user-visible string MUST be a key in one English message catalog,
  never copy hard-coded in a component. There are no other catalogs and no language detection or
  language cookies, and the SDK's components are pinned to English.
- Copy is short and plain, with typographic `’` and `…`.
- In every string Base renders, what a user signs in to and switches between is a "platform",
  never a "tenant"; SDK identifiers such as `tenantKey` keep their names.

Rationale: the maintainer's decision of 2026-12-02, as for the rebuilt CRM, SIS and recruit. It
departs on purpose from the workspace rule that i18n is not optional (en/es/fr/zh), whose
exception in the workspace `CLAUDE.md` must name Base (the maintainer writes that line). One
catalog keeps every string in one place, so languages can return by adding catalogs.

### IX. Existing Endpoints Only

- Base MUST read and write only through platform endpoints that are in production. It MUST NOT
  add a database, a new DM route, or a backend of its own; where the starter has server routes,
  they only call existing endpoints and keep nothing between requests.
- A capability the platform lacks MUST stay out of the app: it is listed under "Waiting on the
  Platform" in the feature's spec, with what Base does today, what it needs, and the pull request
  when one carries it.

Rationale: the maintainer's decision of 2026-12-02 to show each version by deploying it to a
preview address rather than wait for a live preview the platform lacks. As for the rebuilt CRM,
SIS and recruit, a new endpoint is the platform's decision, so Base proposes it and never writes
it.

### X. Lovable Is a Reference Only

- Base MUST NOT take code, copy, design, assets or names from Lovable (lovable.dev). What its
  public docs and pages show its users doing informs what Base builds; every feature MUST be
  specified, designed and worded in Base's own terms, with ibl.ai's look (Principle IV).

Rationale: the maintainer's decision of 2026-12-02. Lovable's docs, pages and client code are its
own; Base builds the same kind of product on ibl.ai's platform, in its own expression.
Principle VII's "no copy from another product" applies to every string.

## Platform & Stack Constraints

- Base is a vibe-starter app: Next.js 16, `@iblai/iblai-js`, Tailwind v4, shadcn/ui, pnpm
  (installs with `--ignore-scripts`), Vitest, Playwright; scaffolded by `/iblai-vibe-ops-init`.
- Multi-org (Principle II): the first plan starts with `/iblai-vibe-auth` → "Going multi-org", the
  OS pattern: the platform in the URL and the platform switcher.

## Development Workflow

- Every feature goes through `/speckit-specify`, `/speckit-clarify`, `/speckit-plan`,
  `/speckit-tasks`, `/speckit-implement` and `/speckit-converge`; before a release, `/speckit-qa`,
  whose answers come back through `/speckit-converge`.
- Every plan names, for each requirement, the ibl.ai skill that builds it, or says why none does.
- Each plan names the existing endpoints it uses; a gap found while planning goes under "Waiting
  on the Platform" in the feature's spec, not into the design.

## Governance

- This constitution governs Base and supersedes any conflicting practice in this repo.
- Amendments go through `/speckit-constitution` with the maintainer's approval.
- Versions follow semver: MAJOR removes or redefines a principle, MINOR adds or materially expands
  a principle or section, PATCH clarifies wording.
- Every `/speckit-plan`'s Constitution Check, and every QA pass, holds the work to these
  principles. A violation stands only with a Complexity Tracking entry naming the simpler
  alternative and why it was rejected.
- Runtime guidance: `AGENTS.md` (`CLAUDE.md` links to it).

**Version**: 1.1.1 | **Ratified**: 2026-12-02 | **Last Amended**: 2026-12-02
