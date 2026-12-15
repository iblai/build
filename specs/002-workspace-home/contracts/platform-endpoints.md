# Platform Endpoints: The Workspace Around Projects

Every endpoint is in production (constitution IX). "SDK" means an SDK component calls it as
shipped; "Base" means Base's code calls it.

| Journey | Endpoint | Caller | Access |
|---|---|---|---|
| HOME-01, HOME-02, ONB-04 | `GET api/core/users/<u>/metadata/` (name) | Base (`useUserMetadata`) | user |
| HOME-03, TPL-03 | spec 001's project start (contracts of spec 001) | Base | admin |
| FIND-01 | `GET dm/api/ai-mentor/orgs/<org>/projects/?shared=true&search=` | Base | admin |
| FIND-02, FIND-03 | `GET …/projects/?shared=true&ordering=-updated_at` | Base | admin |
| NAV-02, NAV-03 | `GET api/billing/account/?platform_key=` | SDK `CreditBalance` | admin |
| ONB-01–ONB-03, ONB-08 | `GET/PUT api/core/users/platform-metadata/` | Base (`useUserSettings`) | user |
| ONB-01, ONB-05 | `PUT api/core/users/update/` (name) | Base (`useUpdateUserAccountMutation`) | user |
| SET-02 | `GET/PUT api/core/platform/`, platform logo | SDK `OrganizationTab` | admin |
| SET-03 | `spend-caps/users/default/`, `spend-caps/users/<u>/` | SDK Billing tab | admin |
| SET-04 | `api/core/platform/api-tokens/` | SDK Account API tab | admin |
| SET-05 | `…/agent-skills/`, mentor skill assignments | SDK `AgentSkillsTab` | admin |
| SET-06 | `api/custom-domains/` | SDK Account Advanced tab | admin |
| SET-07 | `api/core/platforms/<key>/audit-logs/` | SDK `AnalyticsPlatformAuditLog` | admin |
| CONN-01–CONN-09 | `…/users/<u>/mcp-servers/`, `mcp-server-connections/`, `api/ai-account/connected-services/…`, mentor settings `mcp_servers` | SDK `McpTab` | admin |
| AUTO-01–AUTO-06 | `…/users/<u>/periodic-agents/`, `periodic-agent-logs/` | SDK `AgentTasksTab` | admin |
| AUTO-02 (agent picker) | `GET …/mentors/` | Base (`useGetMentorsQuery`) | admin |

No endpoint, so not offered (spec, Waiting on the Platform): ownership transfer, platform data
export, privacy settings, email preferences, other people's projects for members.
