<div align="center">

<a href="https://ibl.ai"><img src="https://ibl.ai/images/iblai-logo.png" alt="ibl.ai" width="300"></a>

# ibl.ai/build

**The open-source app builder for the platforms you run on ibl.ai.**

Describe an app, and an ibl.ai agent builds it on your ibl.ai platform, with its sign-in, agents and admin pages. Watch it work, try every version at desktop, tablet and phone width, and publish the one you like to its own address.

[![Join](https://img.shields.io/badge/Join-blue)](https://ibl.ai/join)
[![About](https://img.shields.io/badge/About-ibl.ai-blue)](https://ibl.ai)
[![Docs](https://img.shields.io/badge/Docs-ibl.ai%2Fdocs-green)](https://ibl.ai/docs)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow)](#license)
[![SOC 2 Type II](https://img.shields.io/badge/SOC_2-Type_II-blue)](https://ibl.ai)
[![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)](https://nextjs.org)

**Live:** [build.iblai.me](https://build.iblai.me) · web only

[Why ibl.ai/build](#why-iblaibuild) · [Features](#features) · [Quick Start](#quick-start) · [Gates](#gates) · [Deployment](#deployment) · [Architecture](#architecture)

</div>

---

## Why ibl.ai/build

|Feature                            |Description                                                                                                                                                                                                            |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 🔓 **Your code, your data** | MIT-licensed and self-hostable. Projects, versions and settings live on your ibl.ai platform, in its metadata and its hosting: no database of the app's own, no second copy.                               |
| 🏢 **Your platform**        | Sign in once with ibl.ai SSO and build on any platform where you are admin, switching between them as in [os.ibl.ai](https://os.ibl.ai). Each platform keeps its own projects, published apps and credits. |
| 🧱 **Apps built on ibl.ai** | The agent starts every app from ibl.ai's own skills ([iblai/base](https://github.com/iblai/base)), so what it builds comes with ibl.ai sign-in, agents and users, and publishes on ibl.ai hosting.         |
| 🔐 **No token of its own**  | The app holds no platform API token: every call goes from your browser with your session, so you build, publish and spend credits as yourself, and the platform refuses what your role may not do.         |

---

## Features

- **Describe**: one box on the public landing page and on Home, checked before anything is sent; a description typed before sign-in survives it and starts its project.
- **Home and templates**: a greeting by first name, your recent projects, and starting points suited to your role (a portfolio, a SaaS landing page, a blog, an internal tool…), each starting a project with its brief written. The Templates page holds them all, with search and categories.
- **Build**: the SDK chat with the builder agent beside a preview; each finished request becomes a version, deployed to the project's own preview address. The first build on a platform sets the agent up there, with its machine, its instructions and ibl.ai's skills. Building spends credits, and only an admin builds: the platform refuses members.
- **Preview**: every version at desktop, tablet and phone width, on any of its pages, reloaded or in its own tab, where sign-in works.
- **Publish**: a ready version goes live at an address you choose; later versions follow it there; take it down and the address is free.
- **Projects**: every project on the platform, yours and other builders', most recently worked on first, with its latest version and its state; search finds one by its name or its description.
- **Connectors and automations**: give the platform's agents outside tools, by signing in to the tool or with a key, and schedule what an agent should do, once, daily, weekly or on a schedule of your own.
- **Settings**: the platform's name and logo, each member's monthly credit limit, the builder agent's instructions and skills, and the audit log; people, API keys and custom domains on the SDK's own pages.
- **Platforms and credits**: switch platforms from the sidebar; an admin who runs out of credits pays on the spot, and members and free-trial users get the SDK's own next step.
- **English, one catalog**: every string in `messages/en.json`, and the SDK's own parts pinned to English.

---

## Quick Start

```bash
git clone https://github.com/iblai/build.git
cd build
cp .env.example .env.local
pnpm install --frozen-lockfile --ignore-scripts
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) and describe an app. Starting sends you to the platform's sign-in app, which brings you back on a new project, on a platform where you are admin. `.env.example` works as it is against hosted `iblai.app` and holds no secret: the app never reads a platform API key. Node 20.9 or later and pnpm 10 (`corepack enable`).

### Scripts

| Command                                  | What it does                                                                                                                |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `pnpm dev` / `pnpm build` / `pnpm start` | Dev server on :3000, the production build, and serving it                                                                   |
| `pnpm typecheck` · `pnpm lint`           | TypeScript, oxlint                                                                                                          |
| `pnpm test`                              | Vitest                                                                                                                      |
| `pnpm e2e:accounts`                      | The two test accounts on the test platform, saved in the gitignored `e2e/.env.development`                                  |
| `pnpm e2e:coverage`                      | The checkpoint ledger, and approximate coverage from the journeys: at least 95 % of app lines and six checkpoints per 1,000 |
| `pnpm qa:check`                          | Every QA finding answered in its feature's spec                                                                             |

---

## Gates

Nothing is called done until these pass:

```bash
pnpm typecheck && pnpm lint && pnpm test && pnpm e2e:coverage && pnpm qa:check && pnpm build
```

- **No hook or CI** runs them yet: run them before you push.
- **The Chrome pass** is the end-to-end test. A change is done when a Claude-driven pass through Claude Code's Chrome integration (`claude --chrome`) has driven every checkpoint it touches and opened every page as an admin and as a member, with the console and network read, against the build that would ship on a throwaway platform. Nothing runs Playwright: the journey files in `e2e/journeys/` are the written steps the pass follows.
- **Test accounts** are signed in by hand: the sign-in app's bot check refuses an automated sign-in, so each account has its own Chrome profile, and the pass asks you to pick it when it changes account. `pnpm e2e:accounts` makes them with the platform API key in `iblai.env` or `.env`; nothing else reads it.
- **Real builds**: the build and publish checkpoints build real apps on the test platform, take minutes and spend its credits. After a pass, `e2e/sweep.mjs`, run in the E2E admin's tab, lists the account's `E2E …` projects and, on your word, removes them with their hosting and records.

The journeys live in [`e2e/`](e2e/); [`e2e/COVERAGE.md`](e2e/COVERAGE.md) maps every route and checkpoint, and the [quickstart](specs/001-describe-build-publish/quickstart.md#the-chrome-pass) says how to run the pass.

---

## Deployment

The app is a front end only: the platform provides sign-in, platforms, agents, hosting and billing.

- **Vercel**: `build.iblai.me` serves the regular Next.js output (`vercel.json`), built with `ENABLE_EXPERIMENTAL_COREPACK=1` so the pinned pnpm is used. A deploy uploads the files from the CLI and never links the Git repository; the CLI doesn't read `.gitignore`, so `.vercelignore` keeps env files, specs and tests out of the upload, except `.env.production`, the public settings a production build bakes in.
- **Node**: `pnpm build && pnpm start` on any host.

`NEXT_PUBLIC_*` values are inlined at build time, so a self-hosted platform sets its addresses before it builds.

### Configuration

`.env.example` holds what hosted `iblai.app` needs; the code's own fallbacks live in [`lib/iblai/config.ts`](lib/iblai/config.ts).

| Variable                           | Default                    | What it sets                                                            |
| ---------------------------------- | -------------------------- | ----------------------------------------------------------------------- |
| `NEXT_PUBLIC_API_BASE_URL`         | `https://api.iblai.app`    | The consolidated API; the DM is under `/dm`                             |
| `NEXT_PUBLIC_AUTH_URL`             | `https://login.<domain>`   | The sign-in app                                                         |
| `NEXT_PUBLIC_BASE_WS_URL`          | `wss://asgi.data.<domain>` | The chat's websocket                                                    |
| `NEXT_PUBLIC_PLATFORM_BASE_DOMAIN` | `iblai.app`                | The platform's domain; without an API base, services use its subdomains |
| `NEXT_PUBLIC_MAIN_TENANT_KEY`      | `main`                     | The shared platform sign-in starts on; nothing is built there           |
| `NEXT_PUBLIC_HOSTING_ZONE`         | `iblai.me`                 | Where ibl.ai hosting serves apps; the preview frames them               |
| `NEXT_PUBLIC_APP_URL`              | the page's origin          | Where the free checkout and the sign-in app return                      |
| `NEXT_PUBLIC_STRIPE_ENABLED`       | `true`                     | Credits: the balance, the plan picker and the out-of-credits notices    |
| `NEXT_PUBLIC_SUPPORT_EMAIL`        | `support@ibl.ai`           | The address the chat footer and error toasts give                       |

---

## Architecture

```
app/
├── page.tsx · start/            # the public landing page, and where sign-in lands
├── platform/[tenantKey]/        # one platform: Home, projects and a project, templates, connectors, automations, settings,
│                                # and the SDK's own pages: profile, account, notifications, admin
├── sso-login-complete/          # the sign-in return
components/landing/ · home/ · projects/ · project/ · settings/ · ui/
lib/base/                        # the platform work: setup, projects, versions, the build turn, hosting, publishing
lib/iblai/                       # config, platform resolution and switching, credits, the session check
messages/en.json                 # the one catalog
proxy.ts                         # the per-request content policy, which lets the preview frame ibl.ai hosting
e2e/ · __tests__/                # journeys (the Chrome pass's written steps) · unit tests
specs/ · .specify/               # the feature specs and constitution (Spec Kit)
```

The app reads and writes through the platform's own endpoints with the SDK's session: a project is a DM project, its details and versions the owner's metadata, the builder agent's record the organization's metadata under `apps.base`, and each version an ibl.ai hosting deploy. What the app may change, and what waits on the platform, is in [`specs/001-describe-build-publish/spec.md`](specs/001-describe-build-publish/spec.md) and the [constitution](.specify/memory/constitution.md); [`AGENTS.md`](AGENTS.md) has the map and the invariants.

---

## Contributing

Every change goes through Spec Kit (`/speckit-specify` to `/speckit-converge`), passes the gates above, and proves itself in the Chrome pass. Before a release, `/speckit-qa` files a QA pass under the feature's `qa/`, and every finding is answered in its spec.

## Resources

- [Documentation](https://ibl.ai/docs)
- [Agentic OS](https://github.com/iblai/os) · [Agentic LMS](https://github.com/iblai/lms) · [ibl.ai/crm](https://github.com/iblai/crm), the sibling apps
- [iblai/base](https://github.com/iblai/base), ibl.ai's skills, where every app built here starts
- [@iblai/iblai-js](https://www.npmjs.com/package/@iblai/iblai-js), the ibl.ai SDK

<div align="center">

## License

MIT License.

**[ibl.ai](https://ibl.ai)** · Your platform's AI, under your control.

</div>
