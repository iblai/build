# Research: The Workspace Around Projects

Read on 2026-12-05 against `@iblai/iblai-js` 3.1.0 (web-containers 2.1.0, data-layer 2.1.0) and
the DM at `dm/v2`.

## R1. Home at the platform root

- **Decision**: `/platform/<key>` is Home; the projects list moves to `/platform/<key>/projects`,
  next to `projects/[projectId]`. Spec 001's journeys that open the list go to the new address.
- **Rationale**: FR-001 opens signed-in builders on Home; the list keeps its own page for FIND-02.
- **Alternatives**: Home at `/home` — every sign-in return and `/start` would need a new target.

## R2. Templates are briefs on the one starter

- **Decision**: `lib/base/templates.ts` holds at least eight templates (id, name, summary,
  category, subcategories, roles, Lucide icon, brief). Picking one runs spec 001's start flow with
  the brief as the description; the starter upload is unchanged.
- **Rationale**: the agent restores every project from one starter upload (spec 001 R-B8); a
  detailed brief is what shapes the version. Screenshots need built versions first (spec
  clarification).
- **Alternatives**: a zip per template — eight more archives in `public/`, and pictures Base has
  not got.

## R3. Sidebar

- **Decision**: `PlatformSidebar` sections: Base (Home, Projects, Templates, Search, Connectors,
  Automations, Settings) and Admin as now. Search opens a dialog instead of navigating. The
  platform switcher and the plan/credit balance stay in the navbar, where the SDK puts them
  (`TenantSwitcher`, `CreditBalance` with `isPlatformNavbarCreditBalanceVisible`), which already
  hides a balance a platform has no account for (NAV-03).
- **Rationale**: the OS shell (IV); moving the balance into the sidebar would restyle the SDK.

## R4. Search

- **Decision**: `GET orgs/<org>/projects/?shared=true&search=<q>&ordering=-updated_at`, kept to
  rows whose mentors include Base's agent, 300 ms after the last keystroke, each request aborting
  the one before.
- **Evidence**: `project_views.py:67` `search_fields = ["name", "description"]`.

## R5. Mine and Shared with me

- **Decision**: split each loaded page by `owner_username` against the signed-in user; the DM
  filters projects only by `shared` (`project_views.py:70`). Each tab says when more remain.
- **Gap**: members see no one's projects (spec, Waiting on the Platform).

## R6. Onboarding

- **Decision**: a dialog in the platform layout, shown when `apps.base.onboardingDone` is not
  true in the user's platform metadata, after it has loaded (a failed read shows nothing and
  retries, never the dialog). Name: `useUpdateUserAccountMutation({ name })`; role, size,
  `onboardingDone: true` through `useUserSettings().update`, read back. Skip writes
  `onboardingDone` with what was answered.
- **Rationale**: per-user data in per-user metadata (I); the account is where the name lives.
- **Test accounts**: `e2e` setup marks onboarding done for the shared accounts; the onboarding
  journey removes the key with the account's own session first.

## R7. Settings

- **Decision**: `/platform/<key>/settings/<section>`, a section list beside the SDK panel:
  Platform → `OrganizationTab`; Members' credit limits → the Account Billing tab (holds the
  new-user spend default, `spend-caps/new-user-default-section`); People → the users page's
  content; API keys → Account `api`; Domains → Account `advanced` (`custom-domain`); Base's agent
  → `AgentSettingsProvider` + `AgentSkillsTab` on Base's agent; Audit log →
  `AnalyticsPlatformAuditLog`. Where only `Account` renders a tab, Account opens on it
  (`targetTab`).
- **Members**: `AdminOnly` as spec 001; the platform refuses the writes (SET-08).
- **Base's instructions**: not editable here (FR-011); skills add to them.

## R8. Connectors

- **Decision**: `AgentSettingsProvider` on Base's agent + `McpTab`: the catalogue, featured
  servers, connect by OAuth or key, add custom, and the agent's switch per connector
  (`connector-management-content.js`, `GET users/<u>/mcp-servers/`).
- **Gaps**: categories show only if the catalogue carries them (spec, Waiting on the Platform).

## R9. Automations

- **Decision**: a picker of the platform's agents (`useGetMentorsQuery`), Base's agent first,
  and `AgentTasksTab` for the picked one (`periodic-agents/`, `periodic-agent-logs/`).
- **Rationale**: the SDK's tasks tab is scoped to one agent; scheduled tasks never touch a project
  (spec clarification).
