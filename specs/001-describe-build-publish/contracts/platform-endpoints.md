# Contract: the platform endpoints Base uses

Every call is an existing production endpoint (constitution IX), made from the browser with the
signed-in admin's session through the SDK where it has a hook. Hosts come from the SDK's config
(`{dm}` is the DM base it resolves). Evidence for each row is in [research.md](../research.md).

| Purpose | Call | SDK | Refusals Base shows | Journeys |
|---|---|---|---|---|
| Platforms and admin status | `GET {dm}/api/core/users/platforms/?username=<self>` | `TenantProvider` → `tenants` | none expected | START-03, START-04, PROJ-05 |
| Sign-in | the Auth SPA round trip | `redirectToAuthSpa`, `SsoLogin` | — | START-02 |
| Base on a platform | organization metadata GET (public) and admin PATCH, under `apps.base` | `useOrgSettings` | 403 for a non-admin | BUILD-05 |
| Create Base's agent | `POST …/orgs/{org}/users/{admin}/mentor-with-settings/` (JSON: `template_name`, `new_mentor_name`; create drops the machine, history and memory fields) | `useCreateMentorMutation` | 403 | BUILD-05 |
| Set its machine and prompt | `PUT …/orgs/{org}/users/{admin}/mentors/{uuid}/settings/` (JSON, partial): `system_prompt`, `enable_virtual_machine: true`, `virtual_machine_egress: "none"`, `show_reasoning: true`, `disable_chathistory: false`, `enable_memory_component: false`, `mentor_visibility: "viewable_by_tenant_admins"`, `allow_anonymous: false`, `allowed_file_upload_extensions: []` | `useEditMentorJsonMutation` | 400 by field, 403 | BUILD-05, BUILD-14 |
| Its instructions skill | `POST …/orgs/{org}/agent-skills/` with `mentor: <uuid>`: private to Base's agent, which reaches it without an assignment (an assignment is refused) | agent-skills hooks | 400 (`slug` exists: updated, next row), 403 | BUILD-05 |
| Update that skill | `GET …/orgs/{org}/agent-skills/?search=<slug>&limit=10` (without `limit` the answer is a bare list), then `PATCH …/agent-skills/{id}/` (JSON: `description`, `instruction`); with the settings row, sent whenever `PlatformSetup.builderVersion` differs (R-B12) | agent-skills hooks | 403, 404 | BUILD-05 |
| A project's session | `POST …/orgs/{org}/users/{me}/sessions/` (`{mentor}`) | — | 403 | BUILD-01 |
| A request (chat turn) | the chat WebSocket; stop through the stop socket | `<Chat>`, `useAdvancedChat`, `stopGenerating` | `payment_required` (402), a spend cap (429 with `error_code: spend_cap_exceeded`; any other 429 is the platform busy), "Invalid session" for another admin | BUILD-01…12, BUILD-18 |
| The starter upload | `POST …/orgs/{org}/users/{me}/chat/files/upload-url/` for `base-starter.zip.b64.txt` (`text/plain`), the presigned upload, then the file reference on the first request | data-layer `getFileUploadUrl`; web-utils `useChatFileUpload` | 400 "not supported by the selected AI model", 400 "not allowed for this mentor", 400 size | BUILD-01 |
| A session's history | `GET …/orgs/{org}/users/{viewer}/sessions/{id}/?page=n` | `<Chat>` | 403 | PROJ-02, PROJ-08, BUILD-12 |
| A version's archive | `GET …/orgs/{org}/users/{owner}/artifacts/{id}/` (`binary_content`, `binary_url`) | — | 404, neither body present | BUILD-02, PUB-04 |
| Deploy (preview or publish) | `POST …/orgs/{org}/users/{owner}/providers/vercel/hosting/deployment/` multipart: `file`, `project`, `framework=nextjs`, `subdomain` (first deploy) | — | 400 by field; 409 address in use; 409 `push_state` (one in flight); 402; 503 (no shared zone); a 202 with no `site_url` | BUILD-02, PUB-01…08 |
| Deploy status | `GET …/deployment/{pk}/` every 3–5 s | — | `push_state: failed` (`push_error`); `ready_state: ERROR` (`error_message`, `build_log_tail`) | BUILD-09, PUB-08 |
| Take down | `DELETE …/deployment/{pk}/` | — | 403, 404 | PUB-06 |
| Project index | `POST …/orgs/{org}/users/{me}/projects/`; `GET …/orgs/{org}/projects/?shared=true&ordering=-updated_at&limit&offset` (`sort` is ignored); after a duplicate name, the owner's names from `GET …/orgs/{org}/users/{me}/projects/?search=<name>&limit=100&offset`, every page; at each request, `PATCH …/orgs/{org}/users/{me}/projects/{id}/` with `{}`, which stamps `updated_at` | `useGetAdminProjectsQuery` | 400 (a duplicate name three times running), 403 | PROJ-01…09, PROJ-15, SEED-05 |
| Project and version detail | `GET`/`PATCH {dm}/api/core/users/platform-metadata/?platform_key={org}` (`&username=<owner>` for another admin); PATCH merges top-level keys | — | 403; any refusal of one owner's read marks only that owner's rows | PROJ-01, PROJ-08, PROJ-16, BUILD-02 |
| Credit balance | `GET {dm}/api/billing/account/` (`available_credits`) | `CreditBalance` | — | BUILD-04, SC-005 |
| Adding credits | the SDK's add-credits flow (`AddCreditsModal`; `<Chat>`'s default 402 handling sends an admin to Billing) | `CreditBalance`, `<Chat>` | — | BUILD-07 |
| A platform of one's own | `GET {dm}/api/service/stripe/checkout/redirect/credits-free-plan/?redirect_url=…&cancel_url=…` (public) | — | — | START-04 |

Rules that hold for every row:

- A refusal is shown where the builder acted, in Base's words, with the next step; Base never
  reports a success the platform has not confirmed (FR-027).
- A write by the owner is read back before Base shows it as done, and again 3 s later (R-D4).
- Nothing here needs a platform API token; `IBLAI_API_KEY` is never read by Base.
