# Research: Describe, Build, Publish (Phase 0)

Pins: DM `dm/v2`@b6bb4c510 (production branch; production reports 6.1.0, and the diff to 6.2.0
touches none of the code cited here), iblai/base@1f340106, the Auth SPA at
iblai-web-frontend@632e5a48e, os@804efb8a, and the SDK installed in this repo (`@iblai/iblai-js`
3.1.0: web-utils 3.0.2, web-containers 2.1.0, data-layer 2.1.0). `M/` is
`web/ibl-ai-apps/ibl-ai-mentor-app/ibl_ai_mentor/` and `C/` is
`web/ibl-dm-core-apps/ibl-dm-core-app/core/` in the DM. Recheck a DM citation with
`git -C dm/v2 grep -n '<pattern>' b6bb4c510 -- '<path>'`.

## R-A1 · Going multi-org

- **Decision**: follow `/iblai-vibe-auth` → "Going multi-org" (`skills/start/iblai-vibe-auth/SKILL.md`
  :404-448): every signed-in page under `app/platform/[tenantKey]/…`; `TenantProvider` gets
  `requestedTenant` from the route, the SDK's own `(tenant, saveRedirect)` for switching, and
  `onTenantMismatch` → `/`; the profile menu's Organizations item opens the sign-in app's
  platform chooser; `onLoginSuccess` writes `app_tenant`; the landing guard resets
  `/platform/<other>` to `/`. `NEXT_PUBLIC_MAIN_TENANT_KEY=main`.
- **Rationale**: the SDK reads the platform from `/platform/<key>` (web-utils
  `auth/index.esm.js:340-343,539`); the OS does exactly this (os `providers/index.tsx:799-815`).
- **Alternatives**: `app/[org]/…` (the SDK would not read it); a switcher of Base's own (the
  sign-in app's chooser exists).
- **Starter files that change**: `lib/iblai/tenant.ts` (`resolveAppTenant`, `checkTenantMismatch`,
  `isTenantAdmin` take the route's key), `providers/iblai-providers.tsx` (`PUBLIC_ROUTES`, the
  "no org" alert, `requestedTenant`, `handleTenantSwitch`), `app/sso-login-complete/page.tsx`,
  `app/(app)/*` moved under the platform route, `components/navbar/user-profile-button.tsx`
  (`showOrganizationsLink` on).

## R-A2 · Which platforms the user builds on

- **Decision**: the SDK's `tenants` list (`TenantProvider` → `useLazyUserPlatformsQuery` → DM
  `GET /api/core/users/platforms/?username=<self>`: `key`, `platform_name`, `is_admin`,
  `is_default`); a platform is buildable when `key !== "main" && is_admin`.
- **Evidence**: `C/urls.py:113`, `C/views/user_management.py:131-136`, `C/serializers.py:126-175`;
  web-utils `index.esm.js:11047-11069`.

## R-A3 · A description typed before sign-in

- **Decision**: keep the draft in `sessionStorage` under one Base key, written on Start, read and
  removed once after sign-in; the return path stays short (`/start`).
- **Rationale**: the SDK clears `localStorage` before it redirects to sign-in
  (`auth/index.esm.js:506`) and keeps only the return path; `sessionStorage` survives the
  same-tab round trip (nothing in web-utils or `SsoLogin` clears it), keeps the draft out of
  URLs, history and logs, and holds no per-user platform data (constitution I governs those).
- **Alternatives**: the return URL's query (works, but the text lands in history, request logs
  and the sign-in app's own storage).
- **Limit**: a sign-in finished from the emailed link opens a new tab, which has no
  `sessionStorage` of the first: the description is lost there (Waiting on the Platform: a store
  for a signed-out visitor's draft).

## R-A4 · Sign-in inside apps Base deploys

- **Decision**: nothing to register. A hosted app signs in like any app.
- **Evidence**: the Auth SPA accepts every return address on purpose
  (iblai-web-frontend `apps/auth/lib/utils/return-url.ts:4`, "Every address is accepted. There is
  deliberately no allowlist of hosts"); the DM has no allowed-origins list (`git grep -i -E
  'allowed_redirect_origin|redirect_origins'` → nothing; control `CORS_ALLOWED_ORIGINS` found).
  A hosted address `<subdomain>.<shared zone>` has a `CustomDomain` row naming its platform, and
  the sign-in app signs a visitor into that platform (DM `services/hosting_domains.py:121-140`,
  `views/custom_domain.py:162-185`).
- **Consequence for the spec**: inside a frame the SDK does not navigate to sign-in; it posts
  `{authExpired: true}` to the parent (web-utils 3.0.2 `auth/index.esm.js:527-528`). Signing in
  to a built app therefore happens in the version's own tab (PREV-05 and FR-014 changed).
- **Docs drift** (iblai/base, the maintainer's call): about twenty lines in the skills still say
  every origin must be registered.

## R-A5 · Creating a platform of one's own

- **Decision**: link to the platform's free-plan checkout,
  `GET <dm>/api/service/stripe/checkout/redirect/credits-free-plan/?redirect_url=<sign-in app>/login?app=custom&redirect-to=<Base>&cancel_url=<same>`
  (public; the DM appends the new `platform_key` and a sign-in token, and the sign-in app signs
  into the new platform).
- **Evidence**: DM `views/stripe.py:73-118`; the sign-in app builds the same URL for its own
  sign-up (`use-auth-navigation.ts:14-26`).
- **Limit**: the production checkout takes no `email`, so the platform goes to whatever address
  is typed at checkout; Base tells the user to use their sign-in email.

## R-C1 · Deploying a version

- **Decision**: `POST {dm}/api/ai-mentor/orgs/{org}/users/{owner}/providers/vercel/hosting/deployment/`,
  multipart `file` (zip), `project`, `framework=nextjs`, and `subdomain` on a project's first
  deploy; 202, then poll `GET …/deployment/{pk}/` every 3–5 s.
- **Limits and refusals**: `project` `^[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?$`; zip ≤ 50 MiB;
  1–2,000 files and ≤ 200 MiB once `.git/`, `node_modules/`, `.next/` and `iblai.env` are
  stripped; `subdomain` one DNS label `^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$`; reserved labels
  (`www api app admin mail smtp ns1 ns2 login auth ibl iblai`) or a label any platform holds →
  409 "Domain '<host>' is already in use"; an upload already in flight → 409 `{error,
  push_state}`; short credits → 402; no shared zone → 503.
- **Done means**: `push_state` `failed`, or `pushed` with a new `last_deployment_id` and a
  terminal `deployment.ready_state` (READY, ERROR, CANCELED). Until the new push lands, the poll
  shows the previous deployment, so "READY" alone is not done. A failed push carries
  `push_error`; a failed build carries `deployment.error_code`, `error_message` and
  `build_log_tail` (the last 20 lines).
- **Evidence**: `M/serializers/hosting_serializers.py:20-68`, `M/services/vercel_hosting.py:61-76,368-375`,
  `M/views/hosting_views.py:815-1065,1111-1157`, `M/models/hosting.py:114-122`.
- **Alternatives**: `framework=static` (needs `next build` in the agent's machine and loses the
  server the starter needs).

## R-C2 · Who deploys, and from where

- **Decision**: Base deploys from the browser with the signed-in admin's DM token
  (`Authorization: Token …`); neither Base nor its agent holds a platform API token.
- **Evidence**: hosting admits an active platform admin (`M/views/hosting_views.py:198-279`);
  CORS allows every origin (`settings/base.py:435`; a live preflight from another origin answered
  `access-control-allow-origin: *` with `authorization` allowed on 2026-12-02).

## R-C3 · Preview and published addresses

- **Decision**: two hosting projects per Base project, both owned by the builder: `<slug>-preview`
  (every version) and `<slug>` (Publish). Base keeps both `pk`s.
- **Rationale**: every deploy is a production deploy of its project, so one project cannot serve
  two versions at two addresses. The address is `site_url`, known at the 202
  (`https://<subdomain>.<zone>`). Subdomains are unique across all platforms: Base generates the
  preview subdomain and retries on 409; the builder chooses the published one.
- **Gap**: no organization-wide list of hosting projects in production (an unmerged DM change
  adds `/v1/apps`); Base reads each of its projects by `pk`.

## R-C4 · Taking an app down

- **Decision**: `DELETE …/deployment/{pk}/` on the published project after the builder confirms;
  204 deletes the Vercel project and frees the subdomain at once.
- **Evidence**: `M/views/hosting_views.py:1289-1349`, `M/services/hosting_domains.py:284-321`.

## R-C5 · Getting the agent's files to a deploy

- **Decision**: the agent zips the app's source and shares it with `share_files` at a path
  unique to the version (`.base/v<n>.zip`); a file ≤ 5 MiB becomes a binary artifact owned by the
  session's user, which Base reads with
  `GET /api/ai-mentor/orgs/{org}/users/{owner}/artifacts/{id}/` (`binary_content`, base64) and
  uploads to hosting.
- **Rationale**: the agent holds no credential, so the platform, not a prompt, keeps it to the
  app (FR-029): hosting refuses scoped tokens (`token_policies_enabled` absent from
  `hosting_views.py`), and a machine secret is substituted by host, not path, so a token in the
  agent's machine would carry an admin's whole reach on the platform.
- **Limits**: `share_files` takes ≤ 10 paths and ≤ 25 MiB per file
  (`IBL_SANDBOX_SHARE_MAX_FILE_BYTES`); above 5 MiB (`agent_fs_artifacts.py:51`) a shared file
  becomes a public code-interpreter file instead, so Base refuses a version zip over 5 MiB with
  that reason. Re-sharing a path replaces its bytes, hence one path per version. This repo's
  starter source is 162 files, about 0.42 MB zipped.
- **Gaps**: a hosting-only credential (needed before an agent could deploy by itself);
  `binary_content` is marked for removal in the DM, after which `binary_url` would need the
  media bucket's CORS (unknown): Base fails loudly if neither works.

## R-C6 · How long a deploy takes

- **Decision**: no measurement exists; plan for minutes (the ops-deploy runbook says "server
  builds a few minutes"; the DM marks a push older than 15 minutes failed). Base times a preview
  out at 15 minutes and records `ready_at - created_at` so the first measurements come from this
  feature.

## R-D1 · Where projects live

- **Decision**: the index is a DM Project per Base project, created by its builder with
  `POST /api/ai-mentor/orgs/{org}/users/{me}/projects/` (`{name, description, shared: true,
  mentors_to_add: [<builder agent>]}`) and listed for admins with
  `GET /api/ai-mentor/orgs/{org}/projects/?shared=true&sort=-updated_at` (pages of ≤ 100,
  `search`); the details live in the builder's per-user platform metadata under one key per
  project (`/api/core/users/platform-metadata/?platform_key={org}`, `&username=<owner>` when
  another admin reads it).
- **Rationale and privacy**: admins see every shared project, everyone else only their own
  (`M/views/project_views.py:129-143`, the shared branch at :138); per-user metadata is readable
  only by the user and the platform's admins (`C/views/user_metadata.py:224,253-265`). Neither is
  a public read.
- **Alternatives rejected**: organization metadata (its GET has no authentication,
  `C/views/platform.py:482-483`, so anyone with the platform key reads it); agent metadata
  (returned to students); session metadata (injected into every prompt); a platform database
  (a database of Base's own, constitution I).
- **Limits**: a Project has no JSON field; only its starter can rename or delete it; the list
  cannot filter by agent, so Base keeps the rows whose agents include its builder agent within
  each page.

## R-D2 · Where versions live

- **Decision**: one metadata key per version in the builder's per-user platform metadata,
  `base:<projectId>:v<n>` → `{n, at, summary, files, preview: {status, deploymentId}, artifactId}`;
  the DM's PATCH merges top-level keys, so an append never rewrites earlier versions.
- **Limit**: every read returns the builder's whole record; summaries are capped and only file
  paths are stored (about 0.3–1 KB per version).

## R-D3 · A project's chat

- **Decision**: one session per project, created with
  `POST /api/ai-mentor/orgs/{org}/users/{me}/sessions/` (`{mentor: <builder agent>}`); the SDK
  `<Chat>` restores it once its id is seeded under `sessionCacheKey(tenantKey, agentId)`.
- **Constraint**: only the session's own user may send in it (`M/services/chat_auth.py:295-296`);
  another admin can read it but not continue it. In this feature a project is worked on by the
  builder who started it; other admins see it read-only (spec changed; Waiting on the Platform:
  continuing a session another admin started).
- **Starter defect**: the starter seeds `map[mentorId]` for `?session=`, but the SDK reads
  `sessionCacheKey(tenantKey, mentorId)` (web-containers 2.1.0 `chat/index.js:265`), so `?session=`
  restores nothing; the same code ships in iblai/base's starter asset.

## R-D4 · Two writers

- **Decision**: one writer per record (the project's builder) and a read-back after each write;
  a missing key is a visible error. An owner's records share one row, which the platform merges
  without a lock, so two writes of different records at the same moment can undo one (PROJ-09,
  2026-12-09): Base's writes take turns across a browser's tabs, and each record is read back again
  3 s later and written again while undone, three times at most (PROJ-17, PROJ-18).
- **Evidence**: no precondition or row lock on the metadata, project or org-metadata writes
  (`git grep -n -i -E 'if-match|HTTP_IF_MATCH|precondition'` → only unrelated hits;
  `select_for_update` absent from those views, present in `mentor_views.py` as the control).

## R-B0 · Whether production runs agents' machines (the gate)

- **Fact**: every machine tool needs the graph agent runner, `ENABLE_GRAPH_LANGCHAIN_AGENTS`,
  default `False` (`web/dl_manager/dl_manager/settings/axd.py:458-459`), and the
  `IBL_SANDBOX_*` settings; nothing in code or memory shows production's values (memory 37792ca5
  says the same for uploads).
- **Decision** (maintainer, 2026-12-02): probe first. The first implementation task sets Base up
  on a throwaway platform and runs one command in the agent's machine; if machines are off, the
  feature stops there and the gap goes under Waiting on the Platform.
- **Outcome** (T001, 2026-12-02, `node scripts/probe-machine.mjs` on the connected test platform
  at iblai.app): passed. An agent from the `ai-mentor` template with
  `enable_virtual_machine: true` and `virtual_machine_egress: "none"` ran `execute`; the machine
  reported 1 CPU, 419 MB of memory and a 939 MB disk. The probe agent was deleted. Three
  details learned: a stream chunk carries `eos: false` and only the last frame `eos: true`; the
  agent delete is `DELETE …/users/{user}/{agent name}/` (a soft delete; the `mentors/{uuid}/`
  detail view has no DELETE); a script may chat with `token_type: "api-token"` and an owner-mode
  key.

## R-B1 · Base's agent on a platform

- **Decision**: the admin's browser creates it once per platform:
  `POST /api/ai-mentor/orgs/{org}/users/{admin}/mentor-with-settings/` (`useCreateMentorMutation`),
  then `PUT …/users/{admin}/mentors/{uuid}/settings/` as JSON (`useEditMentorJsonMutation`) with
  `enable_virtual_machine: true`, `virtual_machine_egress: "none"`, Base's system prompt,
  `show_reasoning: true` (otherwise `<Chat>` hides tool calls), `disable_chathistory: false`,
  `enable_memory_component: false`, `mentor_visibility: "viewable_by_tenant_admins"` with
  `allow_anonymous: false`, and a `metadata` tag;
  its UUID goes to organization metadata under `apps.base` at once (an agent UUID is not
  confidential: the platform already publishes its default agent's there).
- **Egress `none`** _(superseded by spec 007 research.md R2: `public`, to fetch ibl.ai’s base skills)_: the agent installs nothing (R-B3) and receives the starter as an upload
  (R-B2), so it needs no network; with no network and no credential, the platform keeps it to
  the app (FR-029).
- **Members are refused by the platform** (finding C2): an admin-only agent "is in no Students
  policy. Admins, the creator and direct grants only" (`M/models/core.py:3138-3157`). With RBAC on,
  a member holds no chat grant on it, so `authorize` refuses ("You are not permitted to chat with
  this agent", `M/services/chat_auth.py:338-362`); with RBAC off, the chat consumer refuses a
  non-admin the same way unless `allow_anonymous` is set (`M/mentors/consumers.py:836-848`).
  Admin-only is also the model's default (`M/models/core.py:3368`). BUILD-14 holds.
- **Evidence**: `M/serializers/mentor_serializers.py:5121-5193`, `M/models/core.py:3164-3174`,
  `C/views/platform.py:530-558`. A refused egress profile makes the turn run without a machine
  and tells only the model ("the virtual machine is currently unavailable"), so the probe checks
  for a real command result, never for the absence of an error.

## R-B2 · The starter and the agent's instructions

- **Decision**: the instructions are text (Base's system prompt and one private agent skill);
  the app's bytes arrive as a chat upload. Base attaches its own starter archive to a project's
  first request, as one text file holding the zip in base64 (R-B8); every upload of a session is copied into each fresh machine (22 MiB per file,
  64 MiB per session; `M/services/chat_files/workspace.py:121-147`).
- **Rationale**: agent skills load text only and skip binary assets
  (`M/services/agent_skills_loader.py:82-131`), so a starter cannot ship inside a skill; cloning
  from GitHub needs `public` egress.
- **The starter is Base's own copy** of iblai/base's vibe-starter (maintainer's decision,
  2026-12-02): its first-run (`/setup`) and admin reads use the signed-in admin's session, its two
  server routes (`app/api/admin/agents`, `app/api/admin/user-metadata`) are gone, and it needs no
  `IBLAI_API_KEY`, because ibl.ai hosting can set server values only through a file inside the
  upload (the DM strips `iblai.env`; the deploy skill ships `.env.production` in the zip).

## R-B3 · A project's files between requests

- **Facts**: the machine is new every request (1 CPU, 512 MB, 1,024 MB disk, commands 60 s by
  default; `axd.py:587-596`), seeded from a per-session snapshot. Files written with
  `write_file`/`edit_file` are kept one by one; a shell command keeps only its first 20 new or
  changed files; nothing over 512,000 bytes is kept; a session keeps at most 8 MiB; `node_modules`
  is never kept and `.next/` counts (`M/services/sandbox/manager.py:62-66,694-707`).
- **Decision**: the agent changes the app only with `write_file`/`edit_file`, restores the rest
  from the starter upload at the start of every request (`unzip -n`, never overwriting a kept
  file), never installs or builds, and records deletions in `.base/deleted`. The machine is too
  small to install the starter's dependencies (about 1.3 GB), so a version's first build is on
  hosting (BUILD-09).

## R-B4 · What the chat shows of the agent's work

- **Facts**: the chat stream carries each tool call with its full arguments and its result
  (`M/mentors/llm_runners.py:3903-3920,4085-4132`); the SDK keeps them on the streaming message
  (`useAdvancedChat`: `messages`, `currentStreamingMessage`, `stopGenerating`, `sessionId`);
  after a request, the session history carries the whole tool exchange under
  `additional_kwargs.__intermediate_messages__` (`M/views/mentor_views.py:6233-6240`).
- **Decision**: files changed = the paths of the request's `write_file`/`edit_file` calls, plus
  "and other files" when an `execute` result reports changes; the version's archive is the
  request's `share_files` of `.base/out/v<n>.zip`.

## R-B5 · Stop, leaving, and the 15-minute limit

- **Facts**: `stopGenerating` sets a flag the request reads at its next step, so a running
  command finishes first (up to 600 s); a stopped request is saved nowhere and its model use is
  still charged; a closed page ends the request at its next send; there is no wall-clock limit
  (300 steps, 3,600 s per machine) (`M/mentors/consumers.py:2691-2736`,
  `M/mentors/llm_runners.py:3140-3143,3314-3325`).
- **Decision**: Base shows "Stopping…" until the request ends; a version exists only for a
  request that finished; Base's own timer stops a request at 15 minutes and offers Continue;
  leaving asks first.

## R-B6 · Credits

- **Facts**: the balance is `GET /dm/api/billing/account/` (`available_credits`); no route
  reports what one request or session cost (each machine is one ledger row described "Usage");
  credits are checked when a request starts, never midway, and a refusal arrives as
  `error_code: "payment_required"`, status 402, which `<Chat>`'s default 402 handling already
  answers (an admin is sent to Billing) (`billing/services/credit_check.py:328-415`,
  `M/mentors/consumers.py:1183-1207`).
- **Decision**: Base shows the request's running time and the platform's balance; the cost of a
  request is a Waiting entry (spec changed: BUILD-04, BUILD-06, BUILD-07, SC-005).

## R-B7 · Who pays

- **Facts**: machine time is charged to the chatting user's account on that platform: on a
  platform launched through checkout, the platform owner's account; on `main`, the user's own;
  elsewhere, nothing. The rate is a per-platform setting only ibl.ai sets (default $1 per 10
  minutes) and no route exposes it (`M/services/sandbox/billing.py:20-69`).
- **Decision**: Base says "building uses the platform's credits", never a rate it cannot read.

## R-B8 · How the starter reaches the agent (finding C1)

_Superseded by spec 007 research.md R1–R3: Base uploads no starter; the agent clones ibl.ai’s base skills each request._

- **Fact**: the upload route, `POST /api/ai-mentor/orgs/{org}/users/{me}/chat/files/upload-url/`
  (`M/urls/mentor_urls.py:1135`), refuses any content type the agent's model does not list
  ("This file type is not supported by the selected AI model",
  `M/views/file_upload_views.py:260-311`), with no exception for an agent with a machine, and no
  model lists `application/zip` (`rg 'application/zip'` over the mentor app finds nothing; the same
  search finds `application/octet-stream` as a control). A zip upload is therefore refused.
- **Fact**: `text/*` is a document (`M/services/chat_files/policy.py:97-117`), and on the graph
  runner a document "never reaches the provider": the agent reads it through tools and may upload
  up to 25 MB (`policy.py:196-213`); every upload of the session is copied into each fresh machine
  (≤ 22 MiB per file, `policy.py:37`; `M/services/chat_files/workspace.py:121-147`).
- **Decision**: Base sends the starter as one text upload, `base-starter.zip.b64.txt`
  (`text/plain`, the zip in base64, about 0.56 MB), through the SDK's own flow: data-layer
  `getFileUploadUrl`, the presigned upload, and the file reference on the project's first request
  (web-utils `useChatFileUpload`). The agent decodes it with `base64 -d` and unzips it each request.
- **Checked by the probe (T001)**: that the agent's model lists `text/plain` (otherwise the
  upload route refuses it) and that the file appears in the machine. If either fails, the
  fallback is a `custom` egress allowlist holding Base's own host, so the agent downloads the
  zip; if that is refused too, the gap goes under Waiting on the Platform.
- **Also**: the agent's `allowed_file_upload_extensions` stays empty, which allows every
  extension (`M/views/file_upload_views.py:102-117`).
- **Outcome** (T001, 2026-12-02): passed. A `text/plain` upload was accepted for the template's
  model, reached the machine renamed with an id prefix (`ec4ca852_base-probe.txt`), and its
  contents came back through `execute`. The agent finds the starter by the path the
  "Files the user uploaded" note lists, never by a fixed name.

## R-B9 · How the first request carries the starter (implementation, 2026-12-03)

- **Facts**: a chat upload reaches a machine only after a chat message names it in
  `file_references`: the DM creates the `ChatFile` as `pending` at upload-url time and marks it
  `ready` only while the chat consumer processes that message (`M/mentors/consumers.py:590-690`);
  every later turn of the session then seeds it (`M/mentors/llm_runners.py:3511-3533`). The SDK
  `<Chat>` sends a file only from its own composer (web-containers 2.1.0 `chat/index.js:1212-1273`):
  `?prompt=` and the event bus send text only (web-utils 3.0.2 `index.esm.js:19171`), and a second
  `useAdvancedChat` socket's turn cannot be stopped by `<Chat>`'s Stop, which then pauses its own
  socket (`:18116-18124`). Skill text resources live in the agent's state, not its machine
  (`M/services/agent_skills_loader.py:1-17`).
- **Decision**: a new project opens with the description in `<Chat>`'s composer
  (`chatInputSliceActions.setTextareaInput`) and the starter attached with web-utils
  `useChatFileUpload`; the builder's one Send starts it. "Fix it", "Continue" and "Try again" carry
  no file and go through the event bus's `sendChatMessage`. Base stops a turn with the event bus's
  `stopChatGenerating`, only once it streams.

## R-B10 · The composer waits on agent permissions (implementation, 2026-12-03)

- **Fact**: web-utils 3.0.2's `rbac` slice starts with `mentorPermissionsLoaded: false`, and the
  composer holds Send until a host dispatches `markMentorPermissionsLoaded`
  (`chat-input-form.js:117`); only a `MentorProvider` host does. The vibe-starter mounts none, so
  its `<Chat>` never sends (its journeys never send a message).
- **Decision**: Base's store, and the starter's, dispatch `markMentorPermissionsLoaded()` once:
  with RBAC off nothing is awaited, and the platform still refuses a chat to anyone not allowed.
  Upstream (iblai/base starter) is the maintainer's call.

## R-B11 · Kept files come back owned by root (live walk, 2026-12-03)

- **Facts**: the agent's commands and `edit_file` run as `sandbox` (uid 1000); `write_file` and the
  seeding of kept files go through the control plane's `files:batch` PUT, which writes as root
  (`M/langchain/vm_backend.py:297-366`, `M/services/sandbox/manager.py:563-596`). So from a
  project's second request, `/workspace/app` and everything kept under it are root-owned 755/644:
  the first restore's `z.extract` failed there, the agent swapped directories by hand, and
  version 2 shipped 30 files without `package.json` ("No Next.js version detected"). In one
  request, `edit_file` on a file `write_file` just made answers "Permission denied". `sandbox`
  owns `/workspace` (sticky), so it may rename `/workspace/app` in place; a move into another
  directory would also rewrite its `..`, which needs write permission on it (not tried). The DM
  never syncs paths under `.cache` (`manager.py:64-66`).
- **Decision**: the restore renames a root-owned `/workspace/app` to `/workspace/.cache`, unzips
  the starter into a new `/workspace/app` and copies the kept files over it, so the whole app is the
  agent's again; the agent rewrites, never edits, a file it created in the same request.
- **Outcome**: two probe turns in one scratch session on the test platform showed the kept tree
  root-owned, then all of it uid 1000 after the restore, with the kept
  file winning over the starter's and `edit_file` working on it. On project `E2E walk: …`, "Fix it"
  then restored "the starter under 30 kept files", and version 3 (266,639 bytes) built and showed
  the requested change.

## R-B12 · Base keeps its agent current (live walk, 2026-12-03)

- **Fact**: `ensureBase` returned at once for a platform with an agent and a machine check, so a
  changed prompt or skill never reached a platform set up before it.
- **Decision**: `apps.base.builderVersion` holds a digest of the settings and the skill; Base
  re-sends both (PUT settings, PATCH the skill found by slug) when it differs, without checking
  the machine again, before a new project and before a project page loads.

## Spec changes from implementation (2026-12-03)

BUILD-01 (the description waits in the chat with the starter attached; one Send starts it) and a
new Waiting on the Platform entry, "Starting a request by itself" (R-B9). From the live walk:
"Files the agent can change" under Waiting on the Platform (R-B11), `PlatformSetup.builderVersion`
(R-B12), and "Fix it" carries the platform's reason as well as the build's last lines.

## Spec changes from this research (2026-12-02)

BUILD-04, BUILD-06, BUILD-07, SC-005 (no per-request cost; credits checked at start), BUILD-10,
BUILD-18, SC-008 (stop takes effect between steps), BUILD-12, FR-023 (only a session's own user
may continue it), PREV-05, FR-014 (sign-in cannot run inside a frame), START-02, START-04,
SC-006, FR-024, FR-025 (sign-in tab, free-plan platforms), BUILD-05, FR-010 (the machine
check), FR-012 (no platform token in built apps), and nine new Waiting on the Platform entries.
