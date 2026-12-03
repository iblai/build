/**
 * Platform resolution for Base, a multi-org app (constitution II; /iblai-vibe-auth
 * "Going multi-org"): every signed-in page lives under `/platform/<key>/…`, so the
 * URL names the platform. Off those routes it is the one the last sign-in chose.
 */

const PLATFORM_ROUTE = /^\/platform\/([^/]+)/;

/** The platform a path names (`/platform/<key>/…`), or "". */
export function routeTenant(pathname: string): string {
  return PLATFORM_ROUTE.exec(pathname)?.[1] ?? "";
}

/** The platform in the URL, else `app_tenant` (set at sign-in), else the SDK's `tenant`. */
export function resolveAppTenant(): string {
  if (typeof window === "undefined") return "";
  return (
    routeTenant(window.location.pathname) ||
    localStorage.getItem("app_tenant") ||
    localStorage.getItem("tenant") ||
    ""
  );
}

/** A path inside the platform `resolveAppTenant()` names: `"/admin"` → `/platform/<key>/admin`. */
export function platformPath(path = ""): string {
  return `/platform/${resolveAppTenant()}${path}`;
}

export type TenantEntry = {
  key: string;
  is_admin?: boolean;
  platform_name?: string;
  [k: string]: unknown;
};

/** The platforms the signed-in user belongs to (`tenants`), or [] when signed out. */
export function readTenants(): TenantEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const parsed = JSON.parse(localStorage.getItem("tenants") ?? "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/**
 * Whether the user is an admin of the platform `resolveAppTenant()` names. Not the
 * SDK's `useIsAdmin()`, which answers for the SDK's own current platform.
 */
export function isTenantAdmin(): boolean {
  return !!readTenants().find((t) => t.key === resolveAppTenant())?.is_admin;
}

/** The platforms a user can build on: admin there, never the shared `main` (research.md R-A2). */
export function buildablePlatforms(tenants: TenantEntry[]): TenantEntry[] {
  return tenants.filter((t) => t.key !== "main" && t.is_admin);
}
