# CLAUDE.md

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

This is **Base**: someone describes an app, an ibl.ai agent builds it on their
own ibl.ai platform, they try each version in a preview and publish the one they
like (spec `specs/001-describe-build-publish/`). It is built on the `@iblai/iblai-js`
SDK, from **vibe-starter**, and holds no platform API token: every call goes from
the browser with the signed-in admin's session. The app Base's agent builds starts
from the vibe-starter in ibl.ai's skills (`iblai/base`), which the agent clones on
its machine at each request.

## Decisions (from /iblai-vibe-start)

Read `iblai.env` for `PROJECT`, `ARCHITECTURE`, `ACCESS`, `DOMAIN_FOCUS`;
if they are missing, run `/iblai-vibe-start` before substantial work and
record the answers here:

- Project: new
- Architecture: multi-org — a Base workspace is an ibl.ai platform, where the builder is admin, so their apps, hosting, databases and credits live there and publishing works as is; the platform is in the URL (`/iblai-vibe-auth` → "Going multi-org").
- Access: members — the landing page is public and keeps a typed prompt through sign-in; no agent is anonymous.
- Focus: users, agents, organizations

## Spec Kit

Every feature goes through Spec Kit: `/speckit-specify` → `/speckit-clarify` →
`/speckit-plan` → `/speckit-tasks` → `/speckit-implement` → `/speckit-converge`.
Plans are checked against `.specify/memory/constitution.md`; amend it only with
`/speckit-constitution`. After a fresh clone, `/iblai-vibe-spec-kit` reinstalls
the `speckit-*` commands. Before a release, `/speckit-qa` runs a QA pass under the
feature's `qa/` and answers every finding in its spec; `pnpm qa:check` fails on one
left unanswered.

## Start here — what the user says → what to do

| The user says… | Do this |
|---|---|
| "who signs in", "one org or many", "make it multi-organization", "public agent" | `/iblai-vibe-start` (re-run to change the decisions above); mechanics in the vibe repo's `docs/auth-model.md` |
| "chat", "the agent", "assistant" | Already on `/`. No agent yet? An admin runs `/setup` (pick or create). Customize with `/iblai-vibe-agent-chat`. |
| "create an agent", "another agent" | `/iblai-vibe-agent-create` → then `/iblai-vibe-agent-setting` and the tabs in `/iblai-vibe-agent` |
| "users", "admins", "roles", "invite", "who can" | `/iblai-vibe-admin` (User/Admin mode, `/admin/users`), `/iblai-vibe-invite`, `/iblai-vibe-rbac` |
| "remember the user's…", "preferences", "onboarding progress", "custom user fields" | `/iblai-vibe-user-metadata` (`useUserSettings` in `lib/iblai/metadata.ts`) — never localStorage, never your own DB |
| "organization setting", "white-label", "app-wide config" | `/iblai-vibe-org-metadata` (`useOrgSettings`, GET-merge-PUT) + `/iblai-vibe-account` |
| "profile", "avatar", "résumé" | `/iblai-vibe-profile` (already on `/profile`) |
| "remember", "memory", "personalize" | `/iblai-vibe-memory-guide` → `/iblai-vibe-memory`, `/iblai-vibe-agent-memory` |
| "analytics", "usage", "costs", "transcripts", "audit" | `/iblai-vibe-analytics` (already on `/admin/analytics`), `/iblai-vibe-agent-audit` |
| "charge", "pricing", "paywall", "credits", "spend limit" | `/iblai-vibe-pricing` → the rail it picks |
| "notifications" | `/iblai-vibe-notification` (already on `/notifications`) |
| "deploy", "URL", "share it" | `/iblai-vibe-ops-deploy` |
| "iOS", "Android", "Mac", "Windows", "Surface", "Linux", "App Store" | `/iblai-vibe-ops-build`, `/iblai-vibe-ops-release` |
| anything with no component | `/iblai-vibe-api` — server route + `Api-Token`, and the matching `iblai-api-*` skill |
| "tests", "before you show me", "is it done?" | `/iblai-vibe-ops-test` — `pnpm build`, `pnpm test`, then its touch test: the route in a real browser, every control you added, the console, the phone width |

**Freshness rule:** the installed skills are a copy of
[iblai/base](https://github.com/iblai/base), which changes often. If
`.claude/skills/iblai-vibe/SKILL.md` is older than 14 days or older than the
latest release, suggest `/iblai-vibe-ops-upgrade` before substantial work.

Two skill families are installed: `iblai-vibe-*` (mount visual components,
build, ship — this app) and `iblai-api-*` (headless REST, no screen — for
scripts, CI, server routes, and operating the org). See `docs/skill-kinds.md`
in the vibe repo.

Rules that never change: SDK components → shadcn/ui → custom, in that order;
`pnpm install --ignore-scripts`; lowercase project names; ask for a real
agent UUID, never invent one; never print a token; never ask for a password;
before saying "done", run `/iblai-vibe-ops-test` — build, tests, `pnpm e2e:coverage`
at or above 95%, and its touch test in a real browser (Claude in Chrome in Claude
Code, in the Chrome profile kept for tests; the `chrome-devtools` server in Codex
and Cursor); no browser tool → say so, never call it tested.
Journeys are exhaustive: every page, route, control and state you add gets a
checkpoint titled `<ID> · …` in `e2e/journeys/` and `e2e/coverage.json`;
`pnpm e2e:coverage` fails below 95% of app lines or six checkpoints per 1,000.
Nothing runs the journeys: they are the written steps the touch test drives in
Chrome (constitution V).

## Component Priority

1. **ibl.ai components** (`@iblai/iblai-js`) — always first
2. **shadcn/ui** (`pnpm dlx shadcn@latest add <name>`) — everything else
3. **Custom/third-party** — only when neither exists

Do NOT build custom components when an SDK component exists. Do NOT restyle
SDK components — wrap the *container*, never the internals. ibl.ai and
shadcn share one Tailwind theme and render in brand colors automatically.

Before diverging from the ibl.ai design language — another font or weight
scale, a size outside the scale, a new accent colour, restyling SDK
internals, a hand-rolled shell or spinner, a card around an SDK panel, dark
mode — stop and ask with AskUserQuestion: what the language says, what would
change, what it costs. Reuse `components/page-header.tsx`,
`components/empty-state.tsx` and `components/loading-screen.tsx` before
writing new ones; the examples are in `/iblai-vibe-component` (House
components), the wiring in BRAND.md.

## Map of this app

| Where | What |
|---|---|
| `app/page.tsx` (+ `components/landing/`) | base.iblai.me, public: what Base does and the description box; Start keeps the text in `sessionStorage` (`lib/base/draft.ts`) and signs in, back at `/start` |
| `app/start/page.tsx` | After sign-in: the one platform where the user is admin, a choice among several (never `main`), or the free plan (`lib/base/start.ts`) |
| `app/platform/[tenantKey]/layout.tsx` | Every signed-in page: the platform is in the URL; the SDK shell and Base's sidebar |
| `app/platform/[tenantKey]/page.tsx` | Projects: the list (`components/projects/project-list.tsx`, `lib/base/list.ts`) and the box that starts one; sets Base up on a first build (`lib/base/setup.ts`) |
| `app/platform/[tenantKey]/projects/[projectId]/page.tsx` | A project: `components/project/workspace.tsx` — the SDK `<Chat>` on the project's session beside the preview, versions, publishing |
| `app/platform/[tenantKey]/{profile,account,notifications,admin/**}` | The SDK's own pages; admin pages for admins in Admin mode |
| `app/sso-login-complete/` | Sign-in return; `/start` by default |
| `lib/base/` | Base's platform work: `dm.ts` (the one DM client, every failure a `kind`), `setup.ts`, `projects.ts`, `versions.ts`, `turn.ts`, `artifacts.ts`, `hosting.ts`, `pipeline.ts` (a version into the preview), `publish.ts`, `pages.ts`, `request.ts`, `prompts.ts`, `names.ts` |
| `lib/iblai/` | `config.ts` (env), `tenant.ts` (`resolveAppTenant`, `buildablePlatforms`), `metadata.ts` (`useOrgSettings`), `auth-utils.ts` |
| `providers/iblai-providers.tsx`, `store/iblai-store.ts` | SDK providers; public routes are `/` and `/sso-login*`; the store's slice keys are fixed by the SDK |
| `e2e/` | Playwright journeys, one checkpoint per page, control and state: the written steps of the Chrome pass, never run; `COVERAGE.md` + `coverage.json`, checked by `pnpm e2e:coverage`; `sweep.mjs`, run in an E2E account's tab |

## Invariants (and why)

- No `IBLAI_API_KEY`, in the app or `.env.local`: Base and its agent hold no platform
  token (constitution III). Only `e2e/` and `scripts/` read one, to make test accounts.
- The platform comes from the URL (`/platform/<key>/…`); nothing is built on `main`.
- Organization metadata is a public read and PUT replaces it: Base writes only
  `apps.base` (`builderAgentId`, `machineCheckedAt`, `builderVersion`) through
  `useOrgSettings`, GET-merge-PUT, and reads it fresh before acting on it; never a secret.
- Projects are DM projects (`shared: true`, Base's agent among their mentors); their
  details and versions are the owner's per-user platform metadata, `base:project:<id>`
  and `base:version:<id>:<n>`, one writer each, read back after every write.
- Every failure is named in Base's words (`useErrorText`): a refusal by its `kind`,
  never a silent fallback.
- `<Chat>` never remounts except through its `key`; `reactStrictMode` stays `false`
  (SDK voice bug). Keep `public/sw.js` — `ServiceWorkerProvider` registers it.
- The builder's system prompt holds no `{` or `}`: the platform turns them into
  parentheses (`replace_braces`) and breaks the lay-out script in it;
  `__tests__/base-prompts.test.ts` checks.

## SDK Imports

```typescript
import { initializeDataLayer, mentorReducer } from "@iblai/iblai-js/data-layer";
import { AuthProvider, TenantProvider, useChatV2 } from "@iblai/iblai-js/web-utils";
import { Profile, AnalyticsLayout, NotificationDropdown } from "@iblai/iblai-js/web-containers";
import { SsoLogin, UserProfileDropdown, Account, Chat, AgentSearch } from "@iblai/iblai-js/web-containers/next";
```

## Environment

`iblai.env` (gitignored) holds the platform shorthand: `DOMAIN`, `PLATFORM`,
`TOKEN`, optional `IBLAI_USERNAME` — for `scripts/` and `e2e/` only. `.env.local`
(gitignored) is what Next.js reads: `NEXT_PUBLIC_MAIN_TENANT_KEY=main` (the sign-in
default; Base never builds there) and optional `NEXT_PUBLIC_APP_NAME`,
`NEXT_PUBLIC_SUPPORT_EMAIL`, `NEXT_PUBLIC_APP_URL`; never `IBLAI_API_KEY`. The
API/auth/websocket URLs default to hosted iblai.app in `lib/iblai/config.ts`.
`e2e/.env.development` holds the test accounts and `PLAYWRIGHT_PLATFORM`, written by
`pnpm e2e:accounts`.

## Brand

- **Primary** `#0058cc`, **Gradient** `linear-gradient(135deg, #00b0ef, #0058cc)`, button `bg-gradient-to-r from-[#2563EB] to-[#93C5FD] text-white`
- shadcn/ui base-nova (Base UI: `render` prop, not `asChild`), Open Sans (`--font-open-sans` on `<html>`, mapped to `--font-sans`; semibold renders 500, bold 600), Lucide icons; SDK components ship their own styles — do NOT override them

## Layout Patterns

- Page background `var(--sidebar-bg, #fafbfc)`; member pages wrap SDK components in `bg-white rounded-lg border border-[var(--border-color)] overflow-hidden`, `w-full px-4` / `md:w-[75vw] md:px-0`.
- Admin pages host SDK panels the OS way: full width, `flex-1 min-h-0`, the component's own background.
- Mobile safe area: `globals.css` `env(safe-area-inset-*)` on body; `viewport-fit=cover` in `app/layout.tsx`.

## Commands

```bash
pnpm dev             # Dev server (localhost:3000)
pnpm build           # Production build
pnpm typecheck       # Type-check
pnpm test            # Vitest
pnpm e2e:coverage    # Ledger check + approximate e2e coverage from the journeys (≥ 95%)
pnpm e2e:accounts    # Create the two test accounts ahead of time
```
