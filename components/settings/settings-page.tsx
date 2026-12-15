"use client";

import { useTranslations } from "next-intl";
import { Settings as SettingsIcon } from "lucide-react";
import { useSubscriptionConfig, useUsername } from "@iblai/iblai-js/web-utils";
import { AnalyticsPlatformAuditLog, BillingTab } from "@iblai/iblai-js/web-containers";
import { AgentSkillsTab, OrganizationTab } from "@iblai/iblai-js/web-containers/next";
import { PageHeader } from "@/components/page-header";
import { AdminOnly } from "@/components/platform/admin-only";
import { BaseAgentSettings } from "@/components/settings/base-agent";
import { loginReturnUrl } from "@/lib/iblai/auth-utils";
import { readTenants, resolveAppTenant } from "@/lib/iblai/tenant";
import type { Section } from "@/lib/base/settings-sections";


/** Settings: the platform's own pages, one section at a time; the sidebar lists them (spec 005 POLISH-02). */
export function SettingsPage({ section }: { section: Section }) {
  const t = useTranslations("Settings");
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <PageHeader icon={<SettingsIcon />} title={t("title")} description={t(`sections.${section}`)} />
      <AdminOnly>
        <section aria-label={t(`sections.${section}`)} className="flex min-h-0 min-w-0 flex-1 flex-col overflow-auto">
          <Body section={section} />
        </section>
      </AdminOnly>
    </div>
  );
}

function Body({ section }: { section: Section }) {
  const t = useTranslations("Settings");
  const tenant = resolveAppTenant();
  const username = useUsername() ?? "";
  const { mainTenantKey } = useSubscriptionConfig();

  if (section === "audit")
    return (
      // The panel's own box on the header's line, as the other sections' (LOOK-21).
      <div className="px-4 pt-1 pb-6 md:px-8">
        <AnalyticsPlatformAuditLog platformKey={tenant} currentSPA="base" />
      </div>
    );
  if (section === "agent")
    return (
      <div className="flex flex-col gap-3 px-4 pt-1 pb-6 md:px-8">
        <p className="text-sm text-muted-foreground">{t("agentNote")}</p>
        <BaseAgentSettings>
          <AgentSkillsTab />
        </BaseAgentSettings>
      </div>
    );
  if (section === "limits")
    return (
      <div className="px-4 pt-1 pb-6 md:px-8">
        {/* The SDK centres the tab past its 80rem; held to that width, it starts on the header's edge. */}
        <div className="max-w-7xl">
          <BillingTab tenant={tenant} username={username} mainPlatformKey={mainTenantKey} currentUserEmail="" redirectUrl={loginReturnUrl()} />
        </div>
      </div>
    );
  // The SDK's tab takes the platform as the session lists it.
  const current = readTenants().find((entry) => entry.key === tenant);
  if (!current) return <p role="alert" className="p-4 text-sm text-gray-700 md:p-8">{t("noPlatform")}</p>;
  return (
    <div className="px-4 pt-1 pb-6 md:px-8">
      <OrganizationTab platformKey={tenant} tenant={current as unknown as Parameters<typeof OrganizationTab>[0]["tenant"]} setOrganizationLogoFromOutside={() => {}} />
    </div>
  );
}
