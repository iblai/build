# Feature Specification: Apps Start From ibl.ai's Base Skills, Not a Starter Base Ships

**Feature Branch**: `007-base-skills-start`

**Created**: 2026-12-05

**Status**: Draft

**Input**: User description: "do not upload a base.zip.b64.txt, make it a prompt to be part of the template / starting prompt"

## Clarifications

### Session 2026-12-05

- Q: If the upload goes, where should the starter come from? → A (first answer): from the agent's private skill. Research then showed that a skill's files never reach the machine's disk (research.md R1), and the answer changed.
- Q: How should the starter reach the agent, given that? → A: "do not have a base template. everything is via the prompt(s)". Base ships no starter of its own.
- Q: What should every app include by default? → A: "let the vm clone base skills https://github.com/iblai/base". The agent's machine fetches ibl.ai's public `iblai/base` repository (its skills and the starter they scaffold from) at the start of every request, and Base's prompts tell it how to use them. A probe on the test platform proved that a machine with network can do this in seconds (research.md R2).
- Q: How far should the machine's network reach? → A: GitHub only, at first. Probes then showed that the test platform refuses a host list ("egress profile 'custom' not permitted for tenant"; only ibl.ai can allow it), and that the built-in `registries` profile cannot reach GitHub (research.md R2).
- Q: What now? → A: Open internet now. Base's agent gets the `public` profile. It moves to a GitHub-only list once ibl.ai allows host lists, through a builder-version change.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - A first message is only what the builder wrote (Priority: P1)

A builder describes an app and starts a project. Today the chat opens with `base-starter.zip.b64.txt` attached, and that file can fail to upload on its own. After this feature the first message holds the builder's words and nothing else. The agent fetches ibl.ai's base skills on its own machine and builds the app the way those skills say, adapted to Base's rules: no questions first, no install, no token.

**Why this priority**: It is what was asked. It removes a file nobody asked to see and a failure that happens before the agent does anything.

**Independent Test**: Start a project from Home with a description. The composer and the sent message show no attachment. The version that comes back signs people in to the platform, has what was asked for, and builds on hosting.

**Acceptance Scenarios**:

1. **SEED-01** — **Given** an admin on a platform Base is set up on, **When** they describe an app and start it, **Then** the project's chat opens with the description waiting in the composer and no file attached, and the sent message shows no attachment. _[Q1/OK-1]_
2. **SEED-02** — **Given** a project's first request, **When** the agent works, **Then** the chat shows it fetching ibl.ai's base skills and building from them, and the version it hands over holds an app that signs people in to this platform and does what was described.
3. **SEED-03** — **Given** the version from SEED-02, **When** Base puts it in the preview, **Then** it builds on hosting and opens, as a version from the upload did.
4. **SEED-04** — **Given** a project's later request, **When** the agent works on a fresh machine, **Then** it fetches the skills again, keeps every earlier change, and the version holds both.
5. **SEED-05** — **Given** a template chosen from Home or Templates, **When** the project starts, **Then** its first message is the template's prompt alone, with no attachment.

---

### User Story 2 - Setting Base up lets the agent reach ibl.ai's skills (Priority: P1)

The agent's machine had no network. Now it needs GitHub, where ibl.ai's base skills live. A GitHub-only list is not available on platforms yet, so when an admin sets Base up on a platform, or Base brings an older setup up to date, Base gives its agent's machine internet access. The machine check then proves the agent can fetch the skills.

**Why this priority**: Without it, US1's agent cannot fetch anything.

**Independent Test**: Set Base up on a platform that has never had it. The agent's machine fetches `iblai/base` from GitHub during the machine check.

**Acceptance Scenarios**:

1. **SEED-06** — **Given** a platform Base has never set up, **When** an admin sets it up, **Then** Base's agent's machine has internet access, and the machine check passes only when the agent has fetched the skills from GitHub.
2. **SEED-07** — **Given** a platform set up before this feature (no network, instructions that expect an upload), **When** an admin opens Base there, **Then** Base brings the agent's network, instructions and skill up to date before the next build, as it does whenever its builder version changes.
3. **SEED-08** — **Given** a platform that refuses internet access for its machines, or whose machines cannot reach GitHub, **When** setup runs, **Then** setup fails in Base's words, saying the builder cannot reach ibl.ai's skills on this platform, and no build starts.

---

### User Story 3 - Base ships no starter (Priority: P2)

Base itself stops carrying an app: no `starter/` folder, no packed zip and no packing step. What the agent builds comes from ibl.ai's base skills and Base's prompts alone.

**Why this priority**: It completes the move. Otherwise Base keeps a second copy of an app that nothing uses.

**Independent Test**: After a clean build of Base, no starter archive is served and no build step packs one, and a project still builds (US1).

**Acceptance Scenarios**:

1. **SEED-10** — **Given** Base built from a clean checkout, **When** anyone asks for the old starter archive, **Then** it does not exist (404), and Base's build no longer packs one. _[Q1/OK-2]_

---

### User Story 4 - Projects started with the upload keep working (Priority: P2)

Projects started before this feature have the upload in their history, and files the agent kept.

**Why this priority**: Existing projects would otherwise break on their next request.

**Independent Test**: Open a project started before the change and send a request. The version comes back with its earlier changes intact.

**Acceptance Scenarios**:

1. **SEED-11** — **Given** a project started with the upload, **When** its builder sends another request, **Then** the agent fetches the skills, lays them under the kept files without overwriting them, and the version keeps every earlier change.

### Edge Cases

- **GitHub is unreachable or slow for one request**: the agent says it could not fetch ibl.ai's skills and changes nothing. Base shows the request as failed in its own words, and the builder can send it again. The agent never builds from memory.
- **The agent's machine crashes during a request**: the platform tells the agent its machine is unavailable for that chat. Base names the request as failed because the machine stopped, never as a failed fetch, and the builder can send it again.
- **ibl.ai's base repository changes between requests**: each request fetches the repository as it is then. Files the project already changed are never overwritten. Files it never touched may come from a newer starter.
- **The base starter carries server routes that need a platform token**: Base's rule (no token in the app) still holds. The prompts tell the agent to leave those routes out and use the signed-in user's session instead, as Base's own starter did.
- **The base skills expect a person to answer questions, install packages or run a dev server**: the prompts tell the agent to take the recommended answer, never install, never build, and leave building to hosting.
- **A builder deletes a file the starter brings**: the deletion holds on later requests (`.base/deleted`), as today.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: A project's first message MUST carry only the builder's description or the template's prompt: no upload, attachment or file reference.
- **FR-002**: Base MUST stop making, uploading and attaching `base-starter.zip.b64.txt`, and MUST drop the starter upload's failure states.
- **FR-003**: Base MUST ship no starter app: the `starter/` folder, the packed archive and the step that packs it go.
- **FR-004**: The agent's standing instructions MUST tell it, at the start of every request:
  - to fetch ibl.ai's base repository (`github.com/iblai/base`, only what it needs) onto its machine;
  - to lay the starter that the base skills scaffold from under the files it kept, never overwriting them, honouring `.base/deleted`;
  - to follow the base skills for what the request needs.
- **FR-005**: The instructions MUST adapt the base skills to Base's machine:
  - take the recommended answer instead of asking;
  - never install, build or run the app, and leave building to hosting;
  - never put a token, key or password in a file;
  - leave out the starter's server routes that need one;
  - pin the app to this platform.
- **FR-006**: Setting Base up MUST give its agent's machine internet access (the `public` profile), the narrowest setting that reaches GitHub on platforms today. The agent still holds no platform token.
- **FR-007**: The machine check MUST prove that the agent can fetch the base repository. Setup MUST fail visibly, in Base's words, when the platform refuses the list or the fetch fails, and Base MUST NOT start a build on an agent that cannot fetch the skills.
- **FR-008**: The builder version MUST change with this feature, so platforms set up earlier get the network, instructions and skill before their next build.
- **FR-009**: A version MUST build on hosting as a version from the upload did, and its first build MUST NOT depend on files only Base used to carry.
- **FR-010**: Base's own private skill MUST shrink to what is Base-specific (its rules and the hand-over). The map of the old starter goes, since the base skills describe the app.
- **FR-011**: Every string that goes MUST be removed from `messages/en.json`, and every new string added there. The new strings are the network and fetch failures.

### Key Entities

- **Base skills**: ibl.ai's public `iblai/base` repository: the `iblai-vibe-*` skills and the starter they scaffold from. Fetched by the agent each request; Base keeps no copy.
- **Builder version**: the marker that tells Base an older platform needs its agent updated.

### Waiting on the Platform

- **A GitHub-only network for the agent's machine**: the platform accepts a host list (`github.com:443`, `codeload.github.com:443`), but the sandbox refuses the `custom` profile for the test platform, and only ibl.ai can allow it (research.md R2). Meanwhile Base's agent runs with internet access (FR-006). Once ibl.ai allows host lists, a builder-version change moves every platform to the list.

### Follow-ups Outside This Feature

- **Spec 001** says "Base's starter attached" (BUILD-01) and "no network" (R-B1, FR-029). Both are superseded by this spec and get marked there.
- **The base skills could say how they behave on a machine with no person present** (no questions, no install). That belongs to the `iblai/base` repository. Until then, Base's prompts carry the adaptation.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 0 of the e2e build journeys' first messages carry an attachment.
- **SC-002**: A first build succeeds as often as with the upload: the US1 build journeys pass unchanged apart from the attachment checks.
- **SC-003**: Fetching the skills adds under 30 seconds to a request.
- **SC-004**: A project started before the change builds again on its next request, with every earlier change kept.

## Assumptions

- `iblai/base` stays public, and the app its starter scaffolds stays a Next.js app that hosting builds.
- Hosting builds apps without a lockfile Base controls; the base starter brings its own.
- Base's no-token rule (constitution III) and its platform-pinned apps are unchanged. Only where the app's first files come from changes.
- Base's strings are English only.
