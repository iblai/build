/**
 * Where a signed-in visitor goes from `/start` (START-02 to START-04; research.md R-A2, R-A5):
 * straight to their one buildable platform, a choice among several, or the free plan when they
 * have none. `main` is never built on.
 */
import { buildablePlatforms, type TenantEntry } from "../iblai/tenant";

export type StartRoute =
  | { kind: "lost" }
  | { kind: "go"; key: string }
  | { kind: "choose"; platforms: TenantEntry[] }
  | { kind: "none" };

/** `draft` is the kept description; `expected` says one was typed before sign-in. */
export function startRoute(tenants: TenantEntry[], draft: string | null, expected: boolean): StartRoute {
  if (expected && draft === null) return { kind: "lost" };
  const platforms = buildablePlatforms(tenants);
  if (platforms.length === 0) return { kind: "none" };
  return platforms.length === 1 ? { kind: "go", key: platforms[0].key } : { kind: "choose", platforms };
}

/** The free plan's checkout, which comes back through sign-in to `returnTo` on the new platform (R-A5). */
export function freePlanUrl(dmUrl: string, returnTo: string): string {
  const params = new URLSearchParams({ redirect_url: returnTo, cancel_url: returnTo });
  return `${dmUrl.replace(/\/+$/, "")}/api/service/stripe/checkout/redirect/credits-free-plan/?${params}`;
}
