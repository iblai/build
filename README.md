<div align="center">

<a href="https://ibl.ai"><img src="https://ibl.ai/images/iblai-logo.png" alt="ibl.ai" width="300"></a>

# Build

Describe an app. An ibl.ai agent builds it on your own ibl.ai platform, you try every version, and you publish the one you like.

[![Next.js](https://img.shields.io/badge/Next.js-000000?logo=nextdotjs&logoColor=white)](https://nextjs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](#license)

</div>

> **Note:** Base runs against the hosted [iblai.app](https://iblai.app) environment.

---

## Quick Start

```bash
cp .env.example .env.local      # NEXT_PUBLIC_MAIN_TENANT_KEY=main; no API key
pnpm install --ignore-scripts
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) and describe an app. Starting asks you to sign
in at `https://login.iblai.app`; you come back on a new project, on a platform where you are an
admin. Base holds no platform API token: everything it does on a platform, it does as you.

## What Base does

| Step | Where |
|---|---|
| **Describe** | `/` (public) or a platform's projects page: one box, checked before anything is sent |
| **Set up** | The first build on a platform creates Base's agent there, gives it its machine and instructions, and records it in the organization's metadata under `apps.base` |
| **Build** | The project's page: the SDK chat with Base's agent beside a preview; each finished request becomes a version, deployed to the project's preview address |
| **Check** | The preview at desktop, tablet and phone width, on any of the version's pages, reloaded or in its own tab, where sign-in works |
| **Publish** | A ready version goes live at an address you choose; later versions follow it there; take it down and the address is free |
| **Come back** | Every project on the platform, most recently worked on first, with its latest version and its state |

Building spends the platform's credits. Members of a platform see that building needs an admin,
and the platform itself refuses them.

## Project Layout

```text
app/
  page.tsx, start/                 base.iblai.me and where sign-in lands
  platform/[tenantKey]/            the projects list, a project's page, the SDK's own pages
components/
  landing/, projects/, project/    the box, the list, the chat, preview and publishing
lib/base/                          Base's platform work (setup, projects, versions, hosting, publish…)
specs/001-describe-build-publish/  the feature's spec, plan, research and tasks
e2e/                               the checkpoints (journey files, never run), the ledger, the sweep
```

`AGENTS.md` has the map and the invariants; the spec has every scenario and requirement.

## Testing

```bash
pnpm typecheck
pnpm test            # Vitest
pnpm e2e:accounts    # test accounts on the test platform, in e2e/.env.development
pnpm e2e:coverage    # the ledger, and approximate coverage from the journeys (≥ 95%)
```

Every change in behaviour comes with a checkpoint that fails before it and passes after. A change
is done when a Claude-driven Chrome pass, through Claude Code's Chrome integration
(`claude --chrome`), has driven every checkpoint it touches and opened every page as an admin and
as a member, against the build that would ship on the test platform. Nothing runs Playwright: the
journey files in `e2e/journeys/` are the written steps the pass follows. The sign-in app's bot
check refuses an automated sign-in, so each test account has its own Chrome profile, which you
sign in to by hand; the pass asks you to pick the profile when it changes account
([quickstart](specs/001-describe-build-publish/quickstart.md#the-chrome-pass)).

The build and publish checkpoints build real apps on the test platform: they take minutes and
spend its credits. After a pass, `e2e/sweep.mjs`, run in the E2E admin's tab, lists the account's
`E2E …` projects and, on your word, removes them with their hosting and records.
`pnpm e2e:accounts` makes the accounts with the platform API key in `iblai.env` or `.env`; nothing
else reads it.

## Brand

- **Primary**: `#0058cc`
- **Style**: shadcn/ui base-nova, Open Sans, Lucide icons; the SDK's components keep their own styles

## License

MIT — [ibl.ai](https://ibl.ai)
