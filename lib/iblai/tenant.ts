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

/**
 * `current_tenant` as the SDK reads it (`useIsAdmin`, the credits flows): the provider's compact
 * record, small enough for its cookie mirror. A bare key stays one.
 */
export function currentTenantRecord(tenant: unknown): string {
  if (!tenant || typeof tenant !== "object") return String(tenant ?? "");
  const t = tenant as TenantEntry & { metadata?: { is_advertising?: unknown } };
  return JSON.stringify({
    key: t.key,
    is_admin: !!t.is_admin,
    org: t.org,
    platform_name: t.platform_name,
    is_advertising: !!(t.is_advertising ?? t.metadata?.is_advertising),
    is_enterprise: t.is_enterprise,
    show_paywall: t.show_paywall,
    enable_monetization: t.enable_monetization,
  });
}

/** The platforms a user can build on: admin there, never the shared `main` (research.md R-A2). */
export function buildablePlatforms(tenants: TenantEntry[]): TenantEntry[] {
  return tenants.filter((t) => t.key !== "main" && t.is_admin);
}

/**
 * Why Base won't open the platform a path names: `main`, where it never builds, or one the
 * signed-in user isn't on (PROJ-10, PROJ-11). Before the platforms list is known, nothing.
 */
export function platformRefusal(key: string, tenants: TenantEntry[]): "main" | "notYours" | null {
  if (!key) return null;
  if (key === "main") return "main";
  if (tenants.length && !tenants.some((t) => t.key === key)) return "notYours";
  return null;
}

/** Where the read of the builder's platforms stands (FR-021). */
export type PlatformsRead =
  | { status: "reading" }
  | { status: "failed" }
  | { status: "refused"; sessionHolds: boolean }
  | { status: "answered"; tenants: ReadonlyArray<{ key: string }> };

/**
 * The list's read, from the data layer's query: failed when its last read failed or the SDK's
 * provider gave up on the platform, refused on a 403 until the session check says it holds.
 */
export function platformsRead(
  query: { data?: ReadonlyArray<{ key: string }>; error?: unknown; isError: boolean; isFetching: boolean },
  sessionHolds: boolean,
  gaveUp: boolean,
): PlatformsRead {
  if (gaveUp) return { status: "failed" };
  if (query.isError && !query.isFetching) {
    return (query.error as { status?: unknown } | undefined)?.status === 403
      ? { status: "refused", sessionHolds }
      : { status: "failed" };
  }
  return query.data ? { status: "answered", tenants: query.data } : { status: "reading" };
}

export type MembershipView =
  | { show: "platform" }
  | { show: "loading" }
  | { show: "failed" }
  | { show: "refused"; reason: "main" | "notYours" };

/**
 * What Base shows for the platform a path names, from the fresh list (FR-021): the platform only
 * once the list holds it, a list that didn't load named, never a sign-out or a join.
 */
export function membershipView(key: string, read: PlatformsRead): MembershipView {
  if (!key) return { show: "platform" };
  if (key === "main") return { show: "refused", reason: "main" };
  switch (read.status) {
    case "answered":
      return read.tenants.some((t) => t.key === key) ? { show: "platform" } : { show: "refused", reason: "notYours" };
    case "failed":
      return { show: "failed" };
    case "refused":
      return read.sessionHolds ? { show: "failed" } : { show: "loading" };
    default:
      return { show: "loading" };
  }
}
