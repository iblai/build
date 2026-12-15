/** The `Nav` message key naming each signed-in page, by its path after `/platform/<key>`. */
const TITLES: Record<string, string> = {
  "": "home",
  "/projects": "projects",
  "/templates": "templates",
  "/connectors": "connectors",
  "/automations": "automations",
  "/settings": "settings",
  "/profile": "profile",
  "/account": "account",
  "/notifications": "notifications",
  "/admin/users": "users",
  "/admin/analytics": "analytics",
  "/admin/billing": "billing",
  "/admin/memory": "memory",
  "/admin/organization": "organization",
};

/** The top bar's page name for a signed-in path (spec 005 R3); a project sits under Projects, its header naming it. */
export function pageTitle(pathname: string): string | null {
  const rest = pathname.replace(/^\/platform\/[^/]+/, "").replace(/\/$/, "");
  if (rest in TITLES) return TITLES[rest];
  for (const prefix of ["/projects", "/settings", "/notifications", "/admin/analytics"]) if (rest.startsWith(`${prefix}/`)) return TITLES[prefix];
  return null;
}
