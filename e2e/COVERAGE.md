# E2E coverage

Checkpoint-tracked journeys (see `/iblai-vibe-ops-test`): every page and every
user-visible surface has a checkpoint, one Playwright test titled
`<ID> · …`. `coverage.json` is the machine-readable twin: each journey names the
pages and routes it visits. `pnpm e2e:coverage` checks the two against the specs
and the app, then approximates coverage from the journeys — an app file counts
when a journey visits a page that imports it — and fails under 95%. Not counted:
`components/ui/**` (shadcn primitives, reached through the components that use
them). Member journeys (M*) sign in as the member test account, the rest as the
admin; every page lives under `/platform/<key>/`, the key `pnpm e2e:accounts`
writes with the accounts; it creates them all, and `pnpm test:e2e` creates them itself
when they are missing. The default run is Chrome desktop + a phone (the `mobile`
project, a Pixel 7 viewport); `pnpm test:e2e:all` adds Firefox and WebKit.

| # | Journey | Checkpoint | Spec |
|---|---|---|---|
| — | sign-in | both accounts sign in through the login page and return by `/sso-login-complete` | `auth.setup.ts` |
| A1 | auth | an authenticated user reaches a page of their platform | `journeys/auth.journey.spec.ts` |
| A2 | auth | auth tokens are stored in localStorage | `journeys/auth.journey.spec.ts` |
| M3 | member | the profile page carries the app preferences card | `journeys/member.journey.spec.ts` |
| M4 | member | a member never sees admin links or the Admin mode switch; /admin/users sends them home | `journeys/member.journey.spec.ts` |
| M6 | member | an out-of-credits event shows a member the contact-your-admin notice | `journeys/member.journey.spec.ts` |
| M7 | member | a 402 that carries a pricing table opens the plan picker | `journeys/member.journey.spec.ts` |
| D1 | admin | admin links appear in Admin mode and disappear in User mode | `journeys/admin.journey.spec.ts` |
| D2 | admin | /admin/users hosts the Management surface and the invite actions | `journeys/admin.journey.spec.ts` |
| D3 | admin | /admin/analytics renders the tab strip | `journeys/admin.journey.spec.ts` |
| D4 | admin | /admin/organization shows the app settings form | `journeys/admin.journey.spec.ts` |
| K1 | pages | /account shows the organization settings | `journeys/pages.journey.spec.ts` |
| K2 | pages | /notifications shows the notification center | `journeys/pages.journey.spec.ts` |
| K3 | pages | /admin/analytics/users opens inside the analytics tab strip | `journeys/pages.journey.spec.ts` |
| K4 | pages | /admin/analytics/topics opens inside the analytics tab strip | `journeys/pages.journey.spec.ts` |
| K5 | pages | /admin/analytics/transcripts opens inside the analytics tab strip | `journeys/pages.journey.spec.ts` |
| K6 | pages | /admin/analytics/financial opens inside the analytics tab strip | `journeys/pages.journey.spec.ts` |
| K7 | pages | /admin/analytics/reports opens inside the analytics tab strip | `journeys/pages.journey.spec.ts` |
| K8 | pages | /admin/billing mounts the account panel | `journeys/pages.journey.spec.ts` |
| K9 | pages | /admin/memory shows the memory panel | `journeys/pages.journey.spec.ts` |
| K10 | pages | an out-of-credits event from an embedded agent opens the credits flow | `journeys/pages.journey.spec.ts` |
| P1 | mobile | a phone shows every page without sideways overflow | `journeys/mobile.journey.spec.ts` |
| P2 | mobile | the drawer reaches Profile | `journeys/mobile.journey.spec.ts` |
| BUILD-05 | build | the first build on a platform sets Base up there and checks its machine | `journeys/build.journey.spec.ts` |
| BUILD-06 | build | before the first request, Base says building uses the platform’s credits | `journeys/build.journey.spec.ts` |
| BUILD-01 | build | the description waits in the chat with the starter attached, and one Send starts the build | `journeys/build.journey.spec.ts` |
| BUILD-04 | build | while the agent works, the request shows its time and the platform’s balance | `journeys/build.journey.spec.ts` |
| BUILD-02 | build | a finished request becomes a version the preview shows, and a screen reader hears it | `journeys/build.journey.spec.ts` |
| BUILD-19 | build | a thin description gets a first version without questions, and the chat lists what was assumed | `journeys/build.journey.spec.ts` |
| BUILD-03 | build | the preview keeps the ready version while a change is built, then switches to it | `journeys/build.journey.spec.ts` |
| BUILD-13 | build-failures | an empty or too-long description starts nothing and is named beside the box | `journeys/build-failures.journey.spec.ts` |
| BUILD-07 | build-failures | out of credits, the request is refused, the chat says how to add them, and ready versions stay | `journeys/build-failures.journey.spec.ts` |
| BUILD-08 | build-failures | a request that fails on the platform is named, and Try again sends it again | `journeys/build-failures.journey.spec.ts` |
| BUILD-09 | build-failures | a version that does not build is marked failed with the build’s last lines, and Fix it asks the agent | `journeys/build-failures.journey.spec.ts` |
| BUILD-10 | build-failures | stopping the agent shows it stopping, ends the request without a version, and keeps the preview | `journeys/build-failures.journey.spec.ts` |
| BUILD-11 | build-failures | with a typed request unsent, leaving the project or closing the page asks first | `journeys/build-failures.journey.spec.ts` |
| BUILD-18 | build-failures | at 15 minutes of agent time Base stops the request, keeps what was ready, and offers Continue | `journeys/build-failures.journey.spec.ts` |
| BUILD-12 | build-roles | another admin reads a project read-only, with who can continue it, and cannot send | `journeys/build-roles.journey.spec.ts` |
| BUILD-14 | build-roles | a member is never offered a build, and the platform refuses one asked for directly | `journeys/build-roles.journey.spec.ts` |
| BUILD-15 | build-roles | at 412 px chat and preview are two views, nothing scrolls sideways, and every control is a touch target | `journeys/build-roles.journey.spec.ts` |
| BUILD-16 | build-roles | from the keyboard alone the builder sends, stops the agent and moves between chat and preview | `journeys/build-roles.journey.spec.ts` |
| BUILD-17 | build-roles | an app that needs its own agent changes nothing on the platform, and its first run picks or creates one | `journeys/build-roles.journey.spec.ts` |

Not covered yet: the Billing tab itself (the SDK shows Credits only to an
organization with billing enabled; elsewhere `admin/billing` opens on
Organization), the navbar's own controls (bell, profile menu, the drawer's
Escape), saving a preference and reading it back, the org settings form's save
(an org-wide write — intercept the PUT with `page.route` when you add it), error
states (`page.route` answering 500), sign-out (it would end
the shared session), and the invite email round trip (needs an inbox).
