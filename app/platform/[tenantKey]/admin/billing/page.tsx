"use client";

import { CreditCard } from "lucide-react";
import { useTranslations } from "next-intl";
import { BillingTab } from "@iblai/iblai-js/web-containers";
import { getUserEmail, useCurrentTenant, useSubscriptionConfig, useUsername } from "@iblai/iblai-js/web-utils";
import { EmptyState } from "@/components/empty-state";
import { loginReturnUrl } from "@/lib/iblai/auth-utils";
import { resolveAppTenant } from "@/lib/iblai/tenant";

/** The SDK's Billing tab, its checkout back through the sign-in page (CRED-19); none without the paywall (CRED-17). */
export default function AdminBillingPage() {
  const t = useTranslations("Pages.billing");
  const { currentTenant } = useCurrentTenant();
  const username = useUsername() ?? "";
  const { mainTenantKey } = useSubscriptionConfig();
  if (currentTenant && !currentTenant.show_paywall) {
    return (
      <div className="flex flex-1 flex-col px-4 pt-1 pb-6 md:px-8">
        <EmptyState icon={<CreditCard />} title={t("offTitle")} description={t("offDescription")} />
      </div>
    );
  }
  return (
    <div className="min-h-0 flex-1 overflow-auto px-4 pt-1 pb-6 md:px-8">
      {/* The SDK centres the tab past its 80rem; held to that width, it starts on the header's edge. */}
      <div className="max-w-7xl">
        <BillingTab
          tenant={resolveAppTenant()}
          username={username}
          mainPlatformKey={mainTenantKey}
          currentUserEmail={getUserEmail() ?? ""}
          redirectUrl={loginReturnUrl()}
        />
      </div>
    </div>
  );
}
