# Implementation Plan: Apps Start From ibl.ai's Base Skills, Not a Starter Base Ships

**Branch**: `007-base-skills-start` | **Date**: 2026-12-05 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/007-base-skills-start/spec.md`

## Summary

Base stops shipping and uploading a starter. Its agent's machine gets internet access (`public`; a GitHub-only list is refused on the platform today, research.md R2) and, at the start of every request, fetches ibl.ai's `iblai/base` skills and their starter with a shallow, sparse clone into `/workspace/.cache/base` (R3). It lays the starter under the files it kept and follows the `iblai-vibe-*` skills, adapted by Base's prompts:
- no questions, no install, no build;
- no token, so the starter's two token routes are swapped for direct calls with the admin's session (R4);
- the app is pinned to this platform.

Setup sends the new network and instructions, and the machine check proves the clone worked. Any builder-version change re-runs the check (R5). A project's first message is the description alone. `starter/`, the packed zip, the pack step and the upload code go (R6). Projects started with the upload keep their files, since kept files always win (R7); a kept copy of a starter file the project never changed gives way to the starter fetched now (R9).

## Technical Context

**Language/Version**: TypeScript 5, React 19, Next.js 16 (App Router)

**Primary Dependencies**: `@iblai/iblai-js` (web-containers 2.1.0, web-utils 3.0.2, data-layer). After the upload goes, `useChatFileUpload` is no longer used.

**Storage**: organization metadata `apps.base` (`PlatformSetup`, unchanged shape); the agent's settings and private skill on the platform

**Testing**: Vitest (prompts, setup, check parsing); Playwright journeys (start and build without an attachment, setup failure); `pnpm e2e:coverage`

**Target Platform**: browsers; the agent's machine (Linux, git 2.39, python3, internet via `public`)

**Project Type**: web application (single Next.js app)

**Performance Goals**: fetching the skills adds under 30 s to a request (SC-003; probe: 1 s)

**Constraints**:
- no platform token anywhere (constitution III);
- existing endpoints only (IX);
- the machine is new every request, keeps `write_file`/`edit_file` files only and never `.cache`;
- commands are capped at 60 s by default.

**Scale/Scope**: one setup change, one prompt rewrite, the removal of the starter and the upload, journeys updated

## Skills per requirement

| Requirement | Skill |
|---|---|
| FR-006, FR-007 (agent network, machine check) | `/iblai-vibe-agent-virtual-machine`, `/iblai-vibe-agent-sandbox`, `/iblai-vibe-agent-setting` |
| FR-004, FR-005, FR-010 (instructions, private skill) | `/iblai-vibe-agent-skills`, `/iblai-vibe-agent-setting` |
| FR-001, FR-002 (first message) | `/iblai-vibe-agent-chat` |
| FR-008 (builder version in `apps.base`) | `/iblai-vibe-org-metadata` |

## Constitution Check

| Principle | Gate | Status |
|---|---|---|
| I. Platform First | The agent, its settings and its skill stay platform objects. The app the agent builds comes from ibl.ai's own skills. | Pass |
| II. One Architecture | Multi-org and members are unchanged. Nothing is built on `main`. | Pass |
| III. Secrets on the Server | Base and its agent hold no token. The base starter's token routes are removed by the prompts (R4), and the machine's internet access carries no credential. | Pass |
| IV. Looks Like ibl.ai | The only UI change is one fewer attachment and one new failure text in an existing surface. | Pass |
| V. Done Means Tested | The journeys cover SEED-01 to SEED-11. The live build journeys run in CI's PR e2e. | Pass (pending run) |
| VIII. One Vocabulary | The new failure text says "platform" and "ibl.ai's skills", never "tenant". | Pass |
| IX. Existing Endpoints Only | Uses only the existing mentor settings `virtual_machine_egress`. No host-list route is used now. | Pass |
| X. Lovable Reference Only | Not touched. | Pass |

Post-design re-check: unchanged. One change is not covered by any principle: the agent's machine gains internet access. It is recorded under spec Waiting on the Platform with its way back (a GitHub-only list).

## Project Structure

### Documentation (this feature)

```text
specs/007-base-skills-start/
├── spec.md
├── plan.md            # this file
├── research.md        # R1–R7
├── data-model.md
├── contracts/
│   └── agent-instructions.md
├── quickstart.md
├── checklists/requirements.md
└── tasks.md           # /speckit-tasks
```

### Source Code (repository root)

```text
lib/base/
├── prompts.ts         # systemPrompt: fetch + lay out + adapt; SKILL_TEXT: Base's rules only; machine check request
├── setup.ts           # egress "public"; check re-runs on version change; SkillsUnreachable
└── upload.ts          # removed
components/
├── project/chat-pane.tsx        # no starter upload; the description is the first message
└── platform/use-error-text.ts   # SkillsUnreachable; starter.* gone
messages/en.json                 # Project.starter.* gone; Setup.skillsUnreachable added
starter/, scripts/pack-starter.mjs, public/base-starter.zip   # removed
package.json                     # predev/prebuild without the pack step; lint without the starter ignore
tsconfig.json, .gitignore        # starter entries gone
__tests__/                       # base-prompts, base-setup updated; base-upload, pack-starter removed
e2e/journeys/                    # build/start journeys: no attachment; seed.journey.spec.ts (SEED-*)
e2e/coverage.json, e2e/COVERAGE.md
specs/001-describe-build-publish/spec.md, research.md   # BUILD-01 and R-B1 marked superseded
```

**Structure Decision**: one Next.js app as before. The change is confined to `lib/base/` prompts and setup, the chat pane, and the removal of the starter.

## Complexity Tracking

| Departure | Why needed | Simpler alternative rejected because |
|---|---|---|
| The agent's machine gets `public` internet access | The skills live on GitHub, the platform refuses a GitHub-only list (R2), and `registries` cannot reach GitHub | `none` cannot fetch anything. Waiting for ibl.ai would leave nobody able to build (user's choice, 2026-12-05). |
