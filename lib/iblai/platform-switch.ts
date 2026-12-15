/**
 * A switch made in the sign-in service's platform chooser (spec 008): the mark the tab that
 * opened it keeps, where that tab's sign-in lands, and when another open tab follows it.
 */

import { openTenantSwitcher } from "@iblai/iblai-js/web-utils/auth";

// Relative imports (not @/): vitest resolves no alias for lib files.
import { safeRedirectPath } from "./auth-utils";
import config from "./config";
import { routeTenant } from "./tenant";

const MARK_KEY = "base_platform_switch";
/** How long a chooser left open still counts as the switch this tab started. */
const MARK_TTL_MS = 10 * 60_000;

/** The platform this tab was on when it opened the chooser, and when. */
export type SwitchMark = { from: string; at: number };

/** Remember, in this tab only, that it opened the chooser from `from`. */
export function writeSwitchMark(from: string, now = Date.now()): void {
  sessionStorage.setItem(MARK_KEY, JSON.stringify({ from, at: now }));
}

/** This tab's mark, removed as it is read; none once 10 minutes old. */
export function takeSwitchMark(now = Date.now()): SwitchMark | null {
  const raw = sessionStorage.getItem(MARK_KEY);
  sessionStorage.removeItem(MARK_KEY);
  try {
    const mark = JSON.parse(raw ?? "null") as Partial<SwitchMark> | null;
    if (typeof mark?.from !== "string" || typeof mark.at !== "number") return null;
    return now - mark.at < MARK_TTL_MS ? { from: mark.from, at: mark.at } : null;
  } catch {
    return null;
  }
}

/**
 * SsoLogin's `resolveRedirectPath`: after a switch this tab started, the chosen platform's Home,
 * unless the page SsoLogin resolved is already on that platform; otherwise the landing guard.
 */
export function switchLanding(path: string, data: { tenant?: string } | undefined, mark: SwitchMark | null): string {
  const kept = safeRedirectPath(path, data);
  const tenant = data?.tenant;
  if (!mark || !tenant || routeTenant(kept) === tenant) return kept;
  return platformHome(tenant);
}

/** A platform's Home, where a switch lands and other tabs follow it. */
export function platformHome(org: string): string {
  return `/platform/${encodeURIComponent(org)}`;
}

/**
 * The platform to follow when another tab writes `key` (iblai/base#323): a new session token
 * (`dm_token`; a switch that only starts writes `tenant` alone) whose `tenant` isn't this route's.
 */
export function followTarget(key: string | null, value: string | null, tenant: string | null, routeOrg: string): string | null {
  if (!routeOrg || key !== "dm_token" || !value) return null;
  return tenant && tenant !== routeOrg ? tenant : null;
}

/** `followTarget` before a page is up, when nothing can hold work; once one is up, the page decides (FR-014, SWITCH-14). */
export function followBeforePage(pageUp: boolean, key: string | null, value: string | null, tenant: string | null, routeOrg: string): string | null {
  return pageUp ? null : followTarget(key, value, tenant, routeOrg);
}

/** The profile menu's Organizations: mark this tab, then open the chooser in its own tab (FR-001). */
export function openOrganizationChooser(tenantKey: string): void {
  writeSwitchMark(tenantKey);
  openTenantSwitcher({ authUrl: config.authUrl(), tenant: tenantKey, popup: true });
}
