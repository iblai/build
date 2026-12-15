# Data Model: The Workspace Around Projects

## Template (shipped in `lib/base/templates.ts`)

| Field | Type | Rule |
|---|---|---|
| `id` | string | kebab-case, unique |
| `name`, `summary` | message keys | in `messages/en.json` under `Templates.items.<id>` |
| `category` | `"websites" \| "apps"` | |
| `subcategories` | `Subcategory[]` | at least one of: portfolio, saas, blog, internal-tools, dashboards, ecommerce, events, education |
| `roles` | `Role[]` | who sees it first (ONB-08) |
| `icon` | Lucide icon | |
| `brief` | message key | the description the project starts with; ≤ the description limit of spec 001 |

## Onboarding answers (user's platform metadata, `apps.base`)

| Key | Type | Rule |
|---|---|---|
| `onboardingDone` | boolean | true once finished or skipped; never set back by Base |
| `role` | `Role` | Founder, Product, Designer, Engineer, Consultant, Marketing/Sales, Operations, Other |
| `companySize` | `"solo" \| "2-9" \| "10-99" \| "100-999" \| "1000+"` | |

The name is the account's `name` (non-empty, at most 255 characters before sending). The first
word of it greets on Home; none greets without a name (HOME-02).

## Platform records Base reads or writes

Projects, connectors (MCP servers and connections), scheduled tasks (periodic agents and logs),
spend caps, API keys, custom domains, the platform's info and its audit log: the platform's, read
and written only through the endpoints in
[contracts/platform-endpoints.md](./contracts/platform-endpoints.md), mostly by SDK components.
