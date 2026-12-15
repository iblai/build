"use client";

import { Suspense } from "react";

import { SsoLogin } from "@iblai/iblai-js/web-containers/next";

import { switchLanding, takeSwitchMark } from "@/lib/iblai/platform-switch";

/**
 * SSO Login Complete page.
 *
 * The Auth SPA redirects here after successful authentication with
 * user tokens in the query string. The SsoLogin component parses them,
 * stores them in localStorage, and redirects to the saved return path.
 */
export default function SsoLoginCompletePage() {
  return (
    <Suspense fallback={null}>
      <SsoLogin
        localStorageKeys={{
          CURRENT_TENANT: "current_tenant",
          USER_DATA: "userData",
          TENANTS: "tenants",
          AXD_TOKEN: "axd_token",
          AXD_TOKEN_EXPIRES: "axd_token_expires",
          DM_TOKEN: "dm_token",
          DM_TOKEN_EXPIRES: "dm_token_expires",
          EDX_TOKEN_KEY: "edx_jwt_token",
        }}
        redirectPathKey="redirect-to"
        defaultRedirectPath="/start"
        // The platform just chosen is the one resolveAppTenant() reads off the platform routes.
        onLoginSuccess={(data: Record<string, string>) => {
          if (data.tenant) localStorage.setItem("app_tenant", data.tenant);
        }}
        // A switch this tab started lands on the chosen platform's Home (SWITCH-02).
        resolveRedirectPath={(path, data) => switchLanding(path, data, takeSwitchMark())}
      />
    </Suspense>
  );
}
