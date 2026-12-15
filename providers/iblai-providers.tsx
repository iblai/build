"use client";

/**
 * ibl.ai Provider wrapper.
 *
 * Wrap your root layout children with <IblaiProviders> to get:
 *  - Redux store (RTK Query for IBL APIs)
 *  - AuthProvider  (SSO redirect, JWT validation, cross-SPA sync)
 *  - TenantProvider (multi-tenant routing)
 *
 * Usage in app/layout.tsx:
 *
 *   import { IblaiProviders } from "@/providers/iblai-providers";
 *   export default function RootLayout({ children }) {
 *     return <html><body><IblaiProviders>{children}</IblaiProviders></body></html>;
 *   }
 */

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Provider as ReduxProvider } from "react-redux";
import { usePathname, useRouter } from "next/navigation";
import {
  initializeDataLayer,
  type TokenResponse,
} from "@iblai/iblai-js/data-layer";
import {
  AuthProvider,
  deleteCookieOnAllDomains,
  handleTenantSwitch as switchTenant,
  isTenantSwitchInProgress,
  refreshTenantSwitchLock,
  ServiceWorkerProvider,
  SubscriptionConfigProvider,
  syncAuthToCookies,
  TenantProvider,
  useTenantSwitchSync,
} from "@iblai/iblai-js/web-utils";
import { Toaster } from "sonner";
import { RadixPointerEventsGuard } from "@/components/radix-pointer-events-guard";
import { LoadingScreen } from "@/components/loading-screen";
import { PlatformGate } from "@/components/platform/platform-gate";

import { iblaiStore } from "@/store/iblai-store";
import { LocalStorageService } from "@/lib/iblai/storage-service";
import config from "@/lib/iblai/config";
import { currentTenantRecord, resolveAppTenant, routeTenant } from "@/lib/iblai/tenant";
import { redirectToAuthSpa, tokenRefreshUrl } from "@/lib/iblai/auth-utils";
import { isItemPaywall, reportCreditsExhausted } from "@/lib/iblai/credits";
import { platformHome } from "@/lib/iblai/platform-switch";
import { signInIfSessionEnded } from "@/lib/iblai/session-check";
import { useFollowPlatformSwitchBeforePage } from "@/lib/iblai/use-follow-platform-switch";

const storageService = LocalStorageService.getInstance();

/**
 * Routes that do NOT require authentication (`false` = public): the landing page
 * and the sign-in return. Base is multi-org and members-only (constitution II):
 * everything else lives under /platform/<key>/ for that platform's signed-in users.
 */
const PUBLIC_ROUTES = new Map<RegExp, () => Promise<boolean>>([
  [new RegExp("^/$"), async () => false],
  [new RegExp("^/sso-login"), async () => false],
]);

export function IblaiProviders({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();

  // The SDK's credits flows (the 402 next step, the free-trial gate, the plan
  // picker's bullets) read this once; `openBillingTab` is an admin's way to
  // Billing when billing is off (otherwise CreditExhaustionHandler's picker).
  // `mainTenantKey` stays at the SDK's default, the platform's main
  // organization (`main`): where free-trial users live and the only one that
  // sells plans. It is not this app's organization (NEXT_PUBLIC_MAIN_TENANT_KEY).
  const subscriptionConfig = useMemo(
    () => ({
      stripeEnabled: config.stripeEnabled(),
      supportEmail: config.supportEmail(),
      planFeatures: config.planFeatures(),
      openBillingTab: () => router.push(`/platform/${resolveAppTenant()}/admin/billing`),
    }),
    [router],
  );

  // initializeDataLayer MUST be called synchronously before any children
  // render so that Config.lmsUrl / Config.dmUrl are set before RTK Query
  // hooks (e.g. inside the Profile component) fire their first queries.
  // useState initializer runs during the render cycle, not after it.
  const [isInitialized] = useState(() => {
    if (typeof window === "undefined") return false;
    try {
      // (dmUrl, lmsUrl, legacyLmsUrl, storageService, httpErrorHandler,
      //  studioUrl, refreshAuthToken)
      initializeDataLayer(
        config.dmUrl(),
        config.lmsUrl(),
        // Dedicated edX host (learn.*) — NOT lmsUrl: on hosted defaults that
        // is the consolidated API path (api.iblai.app/lms), and the
        // legacy-LMS endpoints + edX iframes live on the real LMS host.
        config.legacyLmsUrl(),
        storageService,
        {
          401: () => redirectToAuthSpa(undefined, undefined, true),
          // Out of credits on a REST call. An item paywall's 402 (`has_access`,
          // `pricing`) belongs to the monetization flows; a credits 402 carries
          // the backend's sentence. Handed to `CreditExhaustionHandler` as the
          // same event an embedded agent sends, so one place shows the next step.
          402: (error) => {
            // The data layer hands over the 402's body itself (spread) or, on
            // its legacy-LMS path, `{ status, body, message }`.
            const raw = (error ?? {}) as Record<string, unknown>;
            const body = (
              raw.body && typeof raw.body === "object" ? raw.body : raw
            ) as Record<string, unknown>;
            if (!isItemPaywall(body)) reportCreditsExhausted(body);
          },
          // A dead session gets 403 on most reads, not 401 (iblai-platform#3111):
          // check once and, if it is dead, refresh as below.
          403: () =>
            void signInIfSessionEnded(config.dmUrl(), () => {
              window.location.href = tokenRefreshUrl();
            }),
        },
        undefined,
        // An expired session goes back through the Auth SPA, as in iblai/os,
        // instead of a re-mint from the edX JWT. Never settles: the page is
        // leaving, and `false` would run the 401 handler, a logout.
        () => {
          window.location.href = tokenRefreshUrl();
          return new Promise<boolean>(() => {});
        },
      );
    } catch (e) {
      console.error("[ibl.ai] initializeDataLayer failed:", e);
    }
    return true;
  });

  // `isInitialized` is false during SSR but true on the client's first render,
  // so gating the tree on it alone makes server and client markup disagree and
  // React throws a hydration mismatch on every route. Gate on a mount flag
  // instead: server and first client render both produce LOADING, and the tree
  // appears on the next commit. The data layer is still initialized
  // synchronously above, before any child can fire a query.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  // Landing from a switch: clear the switching cookie and extend the shared
  // lock, so a stale tab can't switch the session back (FR-006), as the CRM does.
  useEffect(() => {
    deleteCookieOnAllDomains("ibl_tenant_switching", window.location.hostname);
    refreshTenantSwitchLock();
  }, []);
  useTenantSwitchSync();
  // A switch that finishes before this tab's page is up is followed all the same (SWITCH-14).
  useFollowPlatformSwitchBeforePage(routeTenant(pathname ?? ""), platformHome);

  const username = useMemo(() => {
    if (typeof window === "undefined") return "";
    try {
      const raw = localStorage.getItem("userData");
      if (raw) return JSON.parse(raw).user_nicename ?? "";
    } catch { /* ignore */ }
    return "";
  }, []);

  // The platform in the URL, else the one the last sign-in chose (lib/iblai/tenant.ts).
  const tenantKey = resolveAppTenant();

  const isSsoRoute = pathname?.startsWith("/sso-login") ?? false;
  // The public landing page needs no platform.
  const isLanding = pathname === "/";
  const skipTenant = isSsoRoute || isLanding;

  const LOADING = <LoadingScreen />;

  if (!isInitialized || !mounted) return LOADING;

  return (
    <ReduxProvider store={iblaiStore}>
      <SubscriptionConfigProvider config={subscriptionConfig}>
      {/* Recovery for the SDK prompt-gallery teardown defect; see the file. */}
      <RadixPointerEventsGuard />
      <Toaster />
      {/* The SDK <Chat> registers public/sw.js for offline caching in Tauri. */}
      <ServiceWorkerProvider basePath="">
      <AuthProvider
        skip={isSsoRoute}
        redirectToAuthSpa={redirectToAuthSpa}
        username={username}
        pathname={pathname ?? "/"}
        storageService={storageService}
        middleware={PUBLIC_ROUTES}
        enableStorageSync
        fallback={LOADING}
      >
        {/* `main`, a platform the builder isn't on, or a list that didn't load: no SDK provider (PROJ-10, PROJ-11, SESSION-04). */}
        <PlatformGate platform={routeTenant(pathname ?? "")} username={username}>
          {(giveUp) => (
            <TenantProvider
              // Skipped, the SDK's provider returns before its hooks: a fresh one on each change keeps them in order.
              key={skipTenant ? "skipped" : "tenant"}
              skip={skipTenant}
              currentTenant={tenantKey}
              requestedTenant={routeTenant(pathname ?? "")}
              saveCurrentTenant={(t: any) => {
                const key = typeof t === "string" ? t : t?.key ?? String(t);
                // The SDK's record (`useIsAdmin`, the credits flows), and its cookie mirror in the same
                // shape, or the 2 s cookie sync sends the tab to sign in again.
                localStorage.setItem("current_tenant", currentTenantRecord(t));
                localStorage.setItem("tenant", key);
                void syncAuthToCookies(storageService);
              }}
              saveUserTenants={(t: unknown) =>
                localStorage.setItem("tenants", JSON.stringify(t))
              }
              // TenantProvider re-authenticates against the requested tenant and
              // hands back a fresh, tenant-scoped token pair. Without persisting it
              // the next membership check still runs on the pre-switch tokens, so
              // the provider loops on
              //   "User still does not belong to tenant after re-auth"
              // and the app never leaves its loading state. iblai/os wires these up
              // (providers/index.tsx -> saveUserTokens).
              saveUserTokens={(tokens: TokenResponse) => {
                if (tokens?.axd_token) {
                  localStorage.setItem("axd_token", tokens.axd_token.token);
                  localStorage.setItem("axd_token_expires", tokens.axd_token.expires);
                }
                if (tokens?.dm_token) {
                  localStorage.setItem("dm_token", tokens.dm_token.token);
                  localStorage.setItem("dm_token_expires", tokens.dm_token.expires);
                }
              }}
              saveTenant={(t: string) => localStorage.setItem("tenant", t)}
              onAuthFailure={(reason: string) => {
                console.error("[TenantProvider] Auth failure:", reason);
                giveUp?.();
              }}
              // The SDK's own switch: it locks, clears storage and signs in to `tenant`.
              handleTenantSwitch={(tenant: string, saveRedirect: boolean) =>
                switchTenant(tenant, { authUrl: config.authUrl(), saveRedirect })
              }
              // A URL still naming another platform: back to the chooser, unless a switch is mid-way.
              onTenantMismatch={() => {
                if (!isTenantSwitchInProgress()) window.location.href = "/start";
              }}
              // Its sign-out after a failed join: named by the gate instead (FR-021).
              redirectToAuthSpa={(to?: string, key?: string, logout?: boolean) =>
                logout && giveUp ? giveUp() : void redirectToAuthSpa(to, key, logout)
              }
              username={username}
              fallback={LOADING}
            >
              {children}
            </TenantProvider>
          )}
        </PlatformGate>
      </AuthProvider>
      </ServiceWorkerProvider>
      </SubscriptionConfigProvider>
    </ReduxProvider>
  );
}
