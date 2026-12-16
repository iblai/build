# E2E coverage

Checkpoint-tracked journeys (see `/iblai-vibe-ops-test`): every page and every
user-visible surface has a checkpoint, one Playwright test titled
`<ID> · …`. `coverage.json` is the machine-readable twin: each journey names the
pages and routes it visits. `pnpm e2e:coverage` checks the two against the specs
and the app, then approximates coverage from the journeys — an app file counts
when a journey visits a page that imports it — and fails under 95%. Not counted:
`components/ui/**` (shadcn primitives, reached through the components that use
them). Nothing runs these tests (constitution V): each is the written steps of
its checkpoint, which a Claude-driven Chrome pass drives (`/iblai-vibe-ops-test`
→ "Touch test in the browser"). Member checkpoints (M*) are driven in the member
test account's Chrome profile, the rest in the admin's; every page lives under
`/platform/<key>/`, the key `pnpm e2e:accounts` writes with the accounts. The
phone checkpoints (the mobile journey, and the switch, credits and session
journeys again) are driven at 412 px: the window resized, `innerWidth` read.

| # | Journey | Checkpoint | Spec |
|---|---|---|---|
| — | sign-in | both accounts sign in through the login page and return by `/sso-login-complete` | `auth.setup.ts` |
| A1 | auth | an authenticated user reaches a page of their platform | `journeys/auth.journey.spec.ts` |
| A2 | auth | auth tokens are stored in localStorage | `journeys/auth.journey.spec.ts` |
| M3 | member | the profile page carries the app preferences card | `journeys/member.journey.spec.ts` |
| M4 | member | a member never sees admin links or the Admin mode switch; /admin/users sends them home | `journeys/member.journey.spec.ts` |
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
| K8 | pages | /admin/billing mounts the SDK’s Billing tab alone, on a platform whose billing is on | `journeys/pages.journey.spec.ts` |
| K9 | pages | /admin/memory shows the memory panel | `journeys/pages.journey.spec.ts` |
| P1 | mobile | a phone shows every page without sideways overflow | `journeys/mobile.journey.spec.ts` |
| P2 | mobile | the drawer reaches Profile | `journeys/mobile.journey.spec.ts` |
| BUILD-05 | build | the first build on a platform sets Base up there and checks its machine | `journeys/build.journey.spec.ts` |
| BUILD-06 | build | before the first request, Base says building uses the platform’s credits | `journeys/build.journey.spec.ts` |
| BUILD-01 | build | the description waits in the chat with nothing attached, and one Send starts the build | `journeys/build.journey.spec.ts` |
| PREV-07 | build | while the first version is prepared, the preview shows the wait, never “No version yet” | `journeys/build.journey.spec.ts` |
| BUILD-04 | build | while the agent works, the request shows its time and the platform’s balance | `journeys/build.journey.spec.ts` |
| BUILD-02 | build | a finished request becomes a version the preview shows, and a screen reader hears it | `journeys/build.journey.spec.ts` |
| SEED-02 | build | the agent fetched ibl.ai’s base skills and built the app from them (spec 007) | `journeys/build.journey.spec.ts` |
| SEED-03 | build | the version built from the skills opens in the preview | `journeys/build.journey.spec.ts` |
| BUILD-19 | build | a thin description gets a first version without questions, and the chat lists what was assumed | `journeys/build.journey.spec.ts` |
| BUILD-03 | build | the preview keeps the ready version while a change is built, then switches to it | `journeys/build.journey.spec.ts` |
| SEED-04 | build | a later request fetches the skills again and keeps the first version’s app | `journeys/build.journey.spec.ts` |
| BUILD-26 | build | each version keeps its own archive: after version 2, version 1’s still holds version 1’s app | `journeys/build.journey.spec.ts` |
| SEED-08 | seed | a machine that cannot fetch ibl.ai’s skills fails setup in Base’s words, and no build starts | `journeys/seed.journey.spec.ts` |
| SEED-07 | seed | a platform set up by an older Base is brought up to date, its machine checked again, before the next build | `journeys/seed.journey.spec.ts` |
| SEED-06 | seed | setup leaves the agent’s machine with internet access and the check passed by fetching the skills | `journeys/seed.journey.spec.ts` |
| SEED-01 | seed | the first request waits alone in the composer and goes out with no file | `journeys/seed.journey.spec.ts` |
| SEED-05 | seed | a template’s first message is the template’s brief alone | `journeys/seed.journey.spec.ts` |
| SEED-10 | seed | Base serves no starter archive | `journeys/seed.journey.spec.ts` |
| SEED-11 | seed | a project started with the uploaded starter builds again and keeps its earlier change | `journeys/seed.journey.spec.ts` |
| SEED-12 | seed | a request whose fetch of ibl.ai’s skills fails is named as failed, makes no version, and Try again sends it again | `journeys/seed.journey.spec.ts` |
| SEED-13 | seed | a request whose agent’s machine crashed is named so, never as a failed fetch, and Try again sends it again | `journeys/seed.journey.spec.ts` |
| BUILD-13 | build-failures | an empty or too-long description starts nothing and is named beside the box | `journeys/build-failures.journey.spec.ts` |
| BUILD-07 | build-failures | out of credits, the request is refused, the chat says how to add them, and ready versions stay | `journeys/build-failures.journey.spec.ts` |
| BUILD-08 | build-failures | a request that fails on the platform is named, and Try again sends it again | `journeys/build-failures.journey.spec.ts` |
| BUILD-20 | build-failures | a request whose chat errors after the agent finished still becomes a version, as the platform saved it | `journeys/build-failures.journey.spec.ts` |
| BUILD-27 | build-failures | a request whose reply hands over an archive a version already holds makes no new version | `journeys/build-failures.journey.spec.ts` |
| BUILD-29 | build-failures | a request whose hand-over reached the platform but not the chat becomes a version from the saved reply | `journeys/build-failures.journey.spec.ts` |
| BUILD-30 | build-failures | a request that changed the app and handed nothing over is handed over by Base, once, with its own account | `journeys/build-failures.journey.spec.ts` |
| BUILD-31 | build-failures | with nothing saved, or a hand-over that misses too, Base says so and sends nothing more; Try again asks for the hand-over alone | `journeys/build-failures.journey.spec.ts` |
| PREV-06 | build-failures | a preview step that can’t reach the platform says so with Try again, which prepares the version again | `journeys/build-failures.journey.spec.ts` |
| BUILD-09 | build-failures | a version that does not build is marked failed with the build’s last lines, and Fix it asks the agent | `journeys/build-failures.journey.spec.ts` |
| BUILD-10 | build-failures | stopping the agent shows it stopping, ends the request without a version, and keeps the preview | `journeys/build-failures.journey.spec.ts` |
| BUILD-11 | build-failures | with a typed request unsent, leaving the project or closing the page asks first | `journeys/build-failures.journey.spec.ts` |
| BUILD-18 | build-failures | at 15 minutes of agent time Base stops the request, keeps what was ready, and offers Continue | `journeys/build-failures.journey.spec.ts` |
| BUILD-12 | build-roles | another admin reads a project read-only, with who can continue it, and cannot send | `journeys/build-roles.journey.spec.ts` |
| BUILD-14 | build-roles | a member is never offered a build, and the platform refuses one asked for directly | `journeys/build-roles.journey.spec.ts` |
| BUILD-15 | build-roles | at 412 px chat and preview are two views, nothing scrolls sideways, and every control is a touch target | `journeys/build-roles.journey.spec.ts` |
| BUILD-16 | build-roles | from the keyboard alone the builder sends, stops the agent and moves between chat and preview | `journeys/build-roles.journey.spec.ts` |
| BUILD-17 | build-roles | an app that needs its own agent changes nothing on the platform, and its first run picks or creates one | `journeys/build-roles.journey.spec.ts` |
| BUILD-21 | build-roles | the chat keeps its full width: it offers no canvas, and none opens in it | `journeys/build-roles.journey.spec.ts` |
| BUILD-22 | build-roles | the chat names the agent Base, never its internal name | `journeys/build-roles.journey.spec.ts` |
| BUILD-23 | build-roles | Base’s instructions name each version’s file anew, without code the platform could change, and share the path it prints | `journeys/build-roles.journey.spec.ts` |
| BUILD-24 | build-roles | at 412 px the chat’s frame starts and ends on the lines of the project’s title | `journeys/build-roles.journey.spec.ts` |
| PUB-01 | publish | a ready version never published asks for its address, suggested from the project’s name | `journeys/publish.journey.spec.ts` |
| PUB-02 | publish | an address the platform does not allow is named beside the field, and nothing is sent | `journeys/publish.journey.spec.ts` |
| PUB-03 | publish | an address someone already uses is named taken beside the field, and nothing is published | `journeys/publish.journey.spec.ts` |
| PUB-04 | publish | a free address goes live with its address as a link, and the app opens there and signs in | `journeys/publish.journey.spec.ts` |
| PUB-05 | publish | a newer ready version shows as changes not published, and publishing them puts it live at the same address | `journeys/publish.journey.spec.ts` |
| PUB-06 | publish | taking the app down frees its address and keeps the project, and publishing again asks for an address | `journeys/publish.journey.spec.ts` |
| PUB-07 | publish | while a publish is in progress, publishing again starts no second one | `journeys/publish.journey.spec.ts` |
| PUB-08 | publish | a publish that fails is named with Try again, and the address keeps serving what it served | `journeys/publish.journey.spec.ts` |
| PUB-09 | publish | a member is never offered publishing, and the platform refuses one asked for directly | `journeys/publish.journey.spec.ts` |
| PUB-10 | publish | once a first publish is live, the dialog says only that, never that a version replaces itself | `journeys/publish.journey.spec.ts` |
| PUB-11 | publish | a name longer than a suggested address holds is cut at a whole word | `journeys/publish.journey.spec.ts` |
| PROJ-01 | projects | Base lists every project, most recently worked on first, with its latest version, when, and state | `journeys/projects.journey.spec.ts` |
| PROJ-02 | projects | a project opens from the list with its chat and its latest ready version in the preview | `journeys/projects.journey.spec.ts` |
| PROJ-03 | projects | a platform with no projects says there are none yet, and offers the description box | `journeys/projects.journey.spec.ts` |
| PROJ-04 | projects | past one page, the list offers the next | `journeys/projects.journey.spec.ts` |
| PROJ-05 | projects | switching platform changes the address, and the list shows only that platform’s projects | `journeys/projects.journey.spec.ts` |
| PROJ-06 | projects | a member is told building needs an admin, sees no project, and the platform refuses them the list | `journeys/projects.journey.spec.ts` |
| PROJ-07 | projects | a list that fails to load is named with a retry, never shown empty | `journeys/projects.journey.spec.ts` |
| PROJ-08 | projects | after a reload the project, its versions, chat, publish state and request in progress are as the platform holds them | `journeys/projects.journey.spec.ts` |
| PROJ-09 | projects | two projects at work both show as building, and each request goes on without the other | `journeys/projects.journey.spec.ts` |
| PROJ-10 | projects | a platform the builder is not on is named so, theirs is offered, and they stay signed in | `journeys/projects.journey.spec.ts` |
| PROJ-11 | projects | main’s address says Base does not build there and offers a platform, within seconds | `journeys/projects.journey.spec.ts` |
| PROJ-12 | projects | every signed-in page is titled after itself and keeps that title | `journeys/projects.journey.spec.ts` |
| PROJ-13 | projects | an address Base does not have, or a project not on the platform, is named on Base’s own page with a way back | `journeys/projects.journey.spec.ts` |
| PROJ-14 | projects | at desktop width a page header starts on the line of the top bar’s first control | `journeys/projects.journey.spec.ts` |
| PROJ-15 | projects | a request to an older project moves it to the top of the list | `journeys/projects.journey.spec.ts` |
| PROJ-16 | projects | a project whose owner’s records can’t be read says why, and the rest of the list loads | `journeys/projects.journey.spec.ts` |
| PROJ-17 | projects | a change another write undid on the platform is written again, and nothing goes wrong | `journeys/projects.journey.spec.ts` |
| PROJ-18 | projects | a change the platform keeps undoing is named on its project | `journeys/projects.journey.spec.ts` |
| PREV-01 | preview | the preview redraws at desktop, tablet and phone width, the picked one marked | `journeys/preview.journey.spec.ts` |
| BUILD-25 | preview | no file card for the version’s archive shows in the chat, so nothing there opens an editor | `journeys/preview.journey.spec.ts` |
| BUILD-28 | preview | the project page never scrolls as a whole; the chat and the preview scroll inside their panes | `journeys/preview.journey.spec.ts` |
| PREV-02 | preview | one of the version’s pages, or a typed path, opens in the preview | `journeys/preview.journey.spec.ts` |
| PREV-03 | preview | Refresh reloads the same page of the same version | `journeys/preview.journey.spec.ts` |
| PREV-04 | preview | the version opens in a new tab at the project’s preview address, which anyone with it can open | `journeys/preview.journey.spec.ts` |
| PREV-05 | preview | an app with sign-in opens in its own tab to sign in, and comes back signed in | `journeys/preview.journey.spec.ts` |
| START-01 | start | base.iblai.me says what Base does and offers the box, under its own title, signed out | `journeys/start.journey.spec.ts` |
| START-02 | start | a description typed signed out waits in a new project after sign-in in the same tab, started with one action | `journeys/start.journey.spec.ts` |
| START-03 | start | an admin of several platforms chooses where to build before the project starts, and is never offered main | `journeys/start.journey.spec.ts` |
| START-04 | start | with no platform but main, Base offers a free platform, asks for the sign-in email at checkout, and builds nothing | `journeys/start.journey.spec.ts` |
| START-05 | start | a description started signed out is back in the box when the visitor returns without signing in | `journeys/start.journey.spec.ts` |
| START-06 | start | from base.iblai.me, an admin whose browser kept no platforms list reaches their platform, never the free plan | `journeys/start.journey.spec.ts` |
| START-07 | start | a platforms list that doesn’t load is named at /start with Try again, never taken for no platform | `journeys/start.journey.spec.ts` |
| HOME-01 | home | Home greets the builder by first name with the description box | `journeys/home.journey.spec.ts` |
| HOME-02 | home | an account with no name is greeted without one, never by username or email | `journeys/home.journey.spec.ts` |
| HOME-03 | home | a description typed on Home starts a project as the Projects page did | `journeys/home.journey.spec.ts` |
| HOME-04 | home | Home offers no image or video generation | `journeys/home.journey.spec.ts` |
| TPL-01 | home | Home shows Base’s templates with name and one line, and Browse all opens Templates | `journeys/home.journey.spec.ts` |
| TPL-02 | home | Templates searches and filters, says how many matched, and clears a search with no match | `journeys/home.journey.spec.ts` |
| TPL-05 | home | a template whose project fails to start is named with a retry, and nothing is created | `journeys/home.journey.spec.ts` |
| TPL-06 | home | at 412 px the filters fold into one control and nothing scrolls sideways | `journeys/home.journey.spec.ts` |
| TPL-03 | home | a template starts a project with its brief waiting alone, editable | `journeys/home.journey.spec.ts` |
| TPL-04 | home | a version built from a template shows the template’s pages | `journeys/home.journey.spec.ts` |
| HOME-05 | home | Home names a list of projects that failed, with a retry, never as none | `journeys/home.journey.spec.ts` |
| TPL-07 | home | a template’s project is named after the template, not by its brief’s first words | `journeys/home.journey.spec.ts` |
| NAV-01 | navigate | the sidebar holds New project and Base’s rows, the current page marked | `journeys/navigate.journey.spec.ts` |
| NAV-02 | navigate | an admin sees the platform’s credit balance, which leads to its billing | `journeys/navigate.journey.spec.ts` |
| NAV-03 | navigate | a platform with no credit account shows no balance, never a zero | `journeys/navigate.journey.spec.ts` |
| NAV-04 | navigate | New project opens Home with the box focused | `journeys/navigate.journey.spec.ts` |
| NAV-05 | navigate | on a 412 px phone every sidebar row is in the menu and reachable by touch | `journeys/navigate.journey.spec.ts` |
| FIND-01 | navigate | Search finds a project by a word of its name or description and opens it | `journeys/navigate.journey.spec.ts` |
| FIND-02 | navigate | Mine shows the builder’s projects and Shared with me others’, each with who started it | `journeys/navigate.journey.spec.ts` |
| FIND-03 | navigate | none of one’s own but some shared points to Shared with me | `journeys/navigate.journey.spec.ts` |
| FIND-04 | navigate | a search that fails is named with a retry, never no match | `journeys/navigate.journey.spec.ts` |
| FIND-05 | navigate | a tab reads on past pages of someone else’s projects, and is empty only when the platform holds none | `journeys/navigate.journey.spec.ts` |
| FIND-06 | navigate | a search with more matches than it shows says so | `journeys/navigate.journey.spec.ts` |
| NAV-07 | navigate | a failed read of the platform’s settings is named with a retry, on Projects, Connectors and Search | `journeys/navigate.journey.spec.ts` |
| NAV-06 | navigate | a member is offered Home and Profile, and no way to start a project | `journeys/navigate.journey.spec.ts` |
| ONB-05 | onboarding | an empty or too-long name is named beside the field and nothing is saved | `journeys/onboarding.journey.spec.ts` |
| ONB-06 | onboarding | a save the platform refuses is named with a retry, keeping what was typed | `journeys/onboarding.journey.spec.ts` |
| ONB-01 | onboarding | the first signed-in page asks name, then role, then company size, step by step | `journeys/onboarding.journey.spec.ts` |
| ONB-03 | onboarding | finished onboarding is not asked again, in another browser either, and the platform holds the answers | `journeys/onboarding.journey.spec.ts` |
| ONB-04 | onboarding | Home greets by the first word of the name given at onboarding | `journeys/onboarding.journey.spec.ts` |
| ONB-08 | onboarding | the role picked at onboarding puts its templates first | `journeys/onboarding.journey.spec.ts` |
| ONB-02 | onboarding | a skipped step keeps the answers before it, and Skip all ends onboarding for good | `journeys/onboarding.journey.spec.ts` |
| ONB-07 | onboarding | a description typed before sign-in still reaches its project after onboarding | `journeys/onboarding.journey.spec.ts` |
| ONB-09 | onboarding | the name step opens on the account’s name, and going on unchanged writes nothing | `journeys/onboarding.journey.spec.ts` |
| SET-01 | settings | Settings lists its four sections in the sidebar, each opening alone under its own title | `journeys/settings.journey.spec.ts` |
| SET-02 | settings | Platform shows the platform’s name and id as the platform holds them | `journeys/settings.journey.spec.ts` |
| SET-03 | settings | Members’ credit limits opens the platform’s billing with the default limit for members | `journeys/settings.journey.spec.ts` |
| SET-05 | settings | Base’s agent offers skills, and Base’s own instructions are not editable there | `journeys/settings.journey.spec.ts` |
| SET-07 | settings | Audit log lists the platform’s changes | `journeys/settings.journey.spec.ts` |
| SET-08 | settings | a member is shown no admin section, and the platform refuses them | `journeys/settings.journey.spec.ts` |
| CONN-01 | connectors | Connectors shows the platform’s connectors on Base’s agent | `journeys/connectors.journey.spec.ts` |
| CONN-02 | connectors | the catalogue searches its connectors | `journeys/connectors.journey.spec.ts` |
| CONN-03 | connectors | a connector’s page says what it does, whether it is connected, and offers Connect | `journeys/connectors.journey.spec.ts` |
| CONN-04 | connectors | a sign-in connector signs in to its tool and comes back connected | `journeys/connectors.journey.spec.ts` |
| CONN-05 | connectors | a key connector checks its key, and a wrong one is named beside the field | `journeys/connectors.journey.spec.ts` |
| CONN-06 | connectors | Add Connector takes a name and an address, and the connector joins the catalogue on Base’s agent | `journeys/connectors.journey.spec.ts` |
| CONN-07 | connectors | a connected connector given to Base’s agent is usable in its next request | `journeys/connectors.journey.spec.ts` |
| CONN-08 | connectors | removing a connector asks first, and afterwards the platform no longer lists it | `journeys/connectors.journey.spec.ts` |
| CONN-09 | connectors | a member is told connecting needs an admin, and the platform refuses the change | `journeys/connectors.journey.spec.ts` |
| AUTO-01 | automations | Automations shows the picked agent’s tasks, or none, and offers to schedule one | `journeys/automations.journey.spec.ts` |
| AUTO-05 | automations | a task with no name is named beside its field, and nothing is saved | `journeys/automations.journey.spec.ts` |
| AUTO-02 | automations | a scheduled task is listed with its schedule | `journeys/automations.journey.spec.ts` |
| AUTO-03 | automations | a task opens its run logs | `journeys/automations.journey.spec.ts` |
| AUTO-04 | automations | deleting a task asks first, and after a reload it is gone | `journeys/automations.journey.spec.ts` |
| AUTO-06 | automations | a member is told scheduling needs an admin, and the platform refuses the change | `journeys/automations.journey.spec.ts` |
| LOOK-01 | look | a page that is loading shows a skeleton or the spinner, never words | `journeys/look.journey.spec.ts` |
| LOOK-02 | look | a button that waits keeps its label and spins | `journeys/look.journey.spec.ts` |
| LOOK-03 | look | a wait is announced to screen readers | `journeys/look.journey.spec.ts` |
| LOOK-04 | look | a wait that carries information shows no visible words | `journeys/look.journey.spec.ts` |
| LOOK-05 | look | with reduced motion nothing spins or rises | `journeys/look.journey.spec.ts` |
| LOOK-06 | look | Home and the landing page open on a centred prompt with the glow | `journeys/look.journey.spec.ts` |
| LOOK-07 | look | the focused composer takes the gradient border and the gradient Start button | `journeys/look.journey.spec.ts` |
| LOOK-08 | look | a template card lifts the same for pointer and keyboard | `journeys/look.journey.spec.ts` |
| LOOK-09 | look | at 412 px Home and the landing page fit, and every control is reachable | `journeys/look.journey.spec.ts` |
| LOOK-10 | look | Base’s cards share one radius and border, and headers start on the top bar’s line | `journeys/look.journey.spec.ts` |
| LOOK-11 | look | Search opens rising in | `journeys/look.journey.spec.ts` |
| LOOK-12 | look | an empty state carries an icon tile, a title and one action | `journeys/look.journey.spec.ts` |
| LOOK-13 | look | every signed-in page’s header has the gradient tile, its title and a line of purpose | `journeys/look.journey.spec.ts` |
| LOOK-14 | look | every signed-in page fades in; the glow is Home’s alone (spec 006 DENSE-09) | `journeys/look.journey.spec.ts` |
| LOOK-15 | look | an SDK panel sits full width under the header with no card of Base’s around it | `journeys/look.journey.spec.ts` |
| LOOK-16 | look | a project’s preview and versions use Base’s card; the chat keeps the SDK’s look | `journeys/look.journey.spec.ts` |
| LOOK-17 | look | the not-found and refused pages carry the landing’s glow and the gradient way back | `journeys/look.journey.spec.ts` |
| LOOK-18 | look | a row or card under keyboard focus wears the brand’s ring, never a tint alone | `journeys/look.journey.spec.ts` |
| LOOK-19 | look | a project’s rows start on the title’s line and end with the top bar’s last control | `journeys/look.journey.spec.ts` |
| LOOK-20 | look | a project’s address that shows no project is still titled for it | `journeys/look.journey.spec.ts` |
| LOOK-21 | look | Settings’ audit log starts on the header’s line, at 1440 and at 412 px | `journeys/look.journey.spec.ts` |
| POLISH-01 | polish | the sidebar lists each destination once, the footer as the OS has it | `journeys/polish.journey.spec.ts` |
| POLISH-02 | polish | a Settings section shows alone, its sections listed only in the sidebar | `journeys/polish.journey.spec.ts` |
| POLISH-03 | polish | on a 412 px phone the sheet holds the same rows, none twice | `journeys/polish.journey.spec.ts` |
| POLISH-04 | polish | the top bar names the platform and the page | `journeys/polish.journey.spec.ts` |
| POLISH-05 | polish | a page header’s title is the largest text above the content, at least 20 px | `journeys/polish.journey.spec.ts` |
| POLISH-06 | polish | the glow behind Home’s prompt has no bands | `journeys/polish.journey.spec.ts` |
| POLISH-07 | polish | primary buttons hold their text at 4.5:1 across their whole background | `journeys/polish.journey.spec.ts` |
| POLISH-08 | polish | each template has a cover of its own | `journeys/polish.journey.spec.ts` |
| POLISH-09 | polish | a loading list’s placeholders are the shape and height of its rows | `journeys/polish.journey.spec.ts` |
| POLISH-10 | polish | the landing headline leaves no word alone on a line | `journeys/polish.journey.spec.ts` |
| LOGO-01 | logo | the top-left logo is the platform’s, named by the platform, linking to its Home | `journeys/logo.journey.spec.ts` |
| LOGO-04 | logo | the logo fits its slot whole, keeping its proportions | `journeys/logo.journey.spec.ts` |
| LOGO-07 | logo | when the logo cannot load, the platform’s name stands in, never ibl.ai’s logo | `journeys/logo.journey.spec.ts` |
| LOGO-08 | logo | the landing page, with no platform chosen, keeps ibl.ai’s logo | `journeys/logo.journey.spec.ts` |
| LOGO-02 | logo | whatever logo the platform answers with is drawn, named by the platform | `journeys/logo.journey.spec.ts` |
| LOGO-05 | logo | on a 412 px phone the menu shows the platform’s logo, fitted to its slot | `journeys/logo.journey.spec.ts` |
| LOGO-06 | logo | another platform’s pages show that platform’s logo | `journeys/logo.journey.spec.ts` |
| LOGO-03 | logo | a member sees the same platform logo | `journeys/logo.journey.spec.ts` |
| DENSE-01 | dense | a project row holds its picture, name, state and time in at most 64 px | `journeys/dense.journey.spec.ts` |
| DENSE-02 | dense | each state is a pill coloured by its meaning, with its words | `journeys/dense.journey.spec.ts` |
| DENSE-03 | dense | Mine, Shared with me and Search share one line, and Search opens the project search | `journeys/dense.journey.spec.ts` |
| DENSE-04 | dense | on a 412 px phone a row keeps its picture, name and pill | `journeys/dense.journey.spec.ts` |
| DENSE-05 | dense | the top bar is 56 px | `journeys/dense.journey.spec.ts` |
| DENSE-06 | dense | a header’s title is 20 px and the page’s content starts within 150 px | `journeys/dense.journey.spec.ts` |
| DENSE-07 | dense | Home shows the prompt, then recent projects, then one row of four templates | `journeys/dense.journey.spec.ts` |
| DENSE-08 | dense | Templates holds four cards to a row with 56 px covers, filters on one line | `journeys/dense.journey.spec.ts` |
| DENSE-09 | dense | no glow but behind Home’s and the landing page’s prompt | `journeys/dense.journey.spec.ts` |
| DENSE-10 | dense | cards, rows and inputs share an 8 px radius and one border, no resting shadow | `journeys/dense.journey.spec.ts` |
| DENSE-11 | dense | Base’s text keeps to 12, 13, 14, 16 and 20 px | `journeys/dense.journey.spec.ts` |
| DENSE-12 | dense | colour shows only in buttons, links, pills, pictures and covers | `journeys/dense.journey.spec.ts` |
| SWITCH-01 | switch | Organizations opens the sign-in service’s chooser in its own tab, and Base stays where it was | `journeys/switch.journey.spec.ts` |
| SWITCH-02 | switch | a finished switch lands the tab that opened the chooser on the chosen platform’s Home, named in the top bar | `journeys/switch.journey.spec.ts` |
| SWITCH-03 | switch | a switch started from a project page lands on the chosen platform’s Home, not on the project | `journeys/switch.journey.spec.ts` |
| SWITCH-04 | switch | a member who picks their platform lands on it, where Base says building there needs an admin | `journeys/switch.journey.spec.ts` |
| SWITCH-05 | switch | picking ibl.ai’s shared platform lands on Base’s “doesn’t build on this platform” page, with its way back | `journeys/switch.journey.spec.ts` |
| SWITCH-06 | switch | a chooser closed without picking leaves Base as it was, still signed in | `journeys/switch.journey.spec.ts` |
| SWITCH-07 | switch | a sign-in with no switch started still takes a typed description to a new project | `journeys/switch.journey.spec.ts` |
| SWITCH-08 | switch | on a 412 px phone Organizations is reachable by touch, and the switch lands as on a desktop | `journeys/switch.journey.spec.ts` |
| SWITCH-09 | switch | another open tab follows a finished switch to the chosen platform within 5 seconds, still signed in | `journeys/switch.journey.spec.ts` |
| SWITCH-10 | switch | once both tabs settle, both stay on the chosen platform, and neither asks to sign in again | `journeys/switch.journey.spec.ts` |
| SWITCH-11 | switch | a tab holding an unsent message stays, says where the switch went, with Go, and follows once nothing is unsent | `journeys/switch.journey.spec.ts` |
| SWITCH-12 | switch | a session refreshed on the same platform in another tab moves no tab | `journeys/switch.journey.spec.ts` |
| SWITCH-13 | switch | in a held tab, a write the platform refuses is named in its own words, nothing shows as saved, and the switch line stays | `journeys/switch.journey.spec.ts` |
| SWITCH-14 | switch | a tab still loading when a switch finishes follows it too, and never puts the session back | `journeys/switch.journey.spec.ts` |
| CRED-01 | credits | an admin refused for credits gets a notice and, on the same page, the plan picker to change their plan, theirs marked current | `journeys/credits.journey.spec.ts` |
| CRED-02 | credits | Add One-Time Credits closes the picker and opens the platform’s Billing | `journeys/credits.journey.spec.ts` |
| CRED-03 | credits | a plan change the platform accepts shows the new plan and balance without a reload | `journeys/credits.journey.spec.ts` |
| CRED-04 | credits | closed, the picker leaves the page as it was, and the next refusal opens it again | `journeys/credits.journey.spec.ts` |
| CRED-05 | credits | with billing turned off, an admin refused for credits goes to Billing, as before, from User mode too | `journeys/credits.journey.spec.ts` |
| CRED-06 | credits | on a platform whose plan can’t be read, an admin refused for credits goes to Billing and is never shown a plan | `journeys/credits.journey.spec.ts` |
| CRED-07 | credits | in User mode the same picker opens, and Add One-Time Credits turns Admin mode on, then opens Billing | `journeys/credits.journey.spec.ts` |
| CRED-08 | credits | one refusal that reaches Base twice within a second shows one notice and one picker | `journeys/credits.journey.spec.ts` |
| CRED-09 | credits | at 412 px every plan, Add One-Time Credits and Close are in reach of a thumb, and nothing scrolls sideways | `journeys/credits.journey.spec.ts` |
| CRED-10 | credits | a request refused for credits ends so, keeps every ready version, and the picker opens with the project’s line | `journeys/credits.journey.spec.ts` |
| CRED-11 | credits | a publish refused for credits says the platform is out of them, and the picker opens | `journeys/credits.journey.spec.ts` |
| CRED-12 | credits | a preview deploy refused for credits says so on the version, can be tried again, and the picker opens | `journeys/credits.journey.spec.ts` |
| CRED-13 | credits | a member is told their organization ran out of credits, with Contact Now, and offered no plan or Billing | `journeys/credits.journey.spec.ts` |
| CRED-14 | credits | a member whose refusal carries a plan list gets the SDK’s plan picker, no plan marked current, and no checkout opens | `journeys/credits.journey.spec.ts` |
| CRED-15 | credits | a member of a platform that sells its plans to its members gets the plan picker | `journeys/credits.journey.spec.ts` |
| CRED-16 | credits | with no platform but main, /start offers a platform of their own, and no credits notice shows | `journeys/credits.journey.spec.ts` |
| CRED-17 | credits | on a platform whose billing is off, Billing says so instead of the platform’s other settings | `journeys/credits.journey.spec.ts` |
| CRED-18 | credits | Contact Now writes to the platform’s support address, or to Base’s own when the platform names none | `journeys/credits.journey.spec.ts` |
| CRED-19 | credits | the plan picker opened from the top bar’s balance, Billing or Members’ credit limits asks for its plans with a return through the sign-in page | `journeys/credits.journey.spec.ts` |
| SESSION-01 | session | a session the platform no longer accepts signs in again on opening a page, back to that page, with no refusal shown | `journeys/session.journey.spec.ts` |
| SESSION-02 | session | a session that ends mid-use signs in again on Base’s next refused call, back to the page it was for | `journeys/session.journey.spec.ts` |
| SESSION-03 | session | a live session’s refusal is named in Base’s words and sends nobody to sign in | `journeys/session.journey.spec.ts` |
| SESSION-04 | session | a list of the builder’s platforms that doesn’t load is named with a retry, and nobody is signed out | `journeys/session.journey.spec.ts` |

Not covered yet: the SDK's Billing tab beyond its sections and Change Plan (K8,
CRED-06 and CRED-19 route the platform's billing on): its Add Credits,
auto-recharge and limit writes, which reach Stripe or change the platform's
real limits, the navbar's own controls (bell, the profile menu's rows other
than Organizations, the drawer's Escape), the sign-in service's real chooser
(the switch journeys finish its switch themselves), saving a preference and reading it back, the org settings form's save
(an org-wide write — intercept the PUT with `page.route` when you add it), error
states other than the 500s HOME-05, TPL-05, FIND-04, NAV-07, ONB-06 and PROJ-07
route, sign-out (it would end
the shared session), and the invite email round trip (needs an inbox).
