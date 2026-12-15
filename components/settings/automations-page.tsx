"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Clock } from "lucide-react";
import { useUsername } from "@iblai/iblai-js/web-utils";
import { useGetMentorsQuery } from "@iblai/iblai-js/data-layer";
import { AgentSettingsProvider, AgentTasksTab } from "@iblai/iblai-js/web-containers/next";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { AdminOnly } from "@/components/platform/admin-only";
import { useErrorText } from "@/components/platform/use-error-text";
import { Button } from "@/components/ui/button";
import config from "@/lib/iblai/config";
import { useOrgSettings, type OrgSettings } from "@/lib/iblai/metadata";
import { resolveAppTenant } from "@/lib/iblai/tenant";
import type { PlatformSetup } from "@/lib/base/setup";

type Mentor = { unique_id?: string; name?: string };

/** Scheduled tasks of one of the platform's agents, Base's first (AUTO-01 to AUTO-06). */
export function AutomationsPage() {
  const t = useTranslations("Automations");
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <PageHeader icon={<Clock />} title={t("title")} description={t("description")} />
      <AdminOnly>
        <Tasks />
      </AdminOnly>
    </div>
  );
}

function Tasks() {
  const t = useTranslations("Automations");
  const st = useTranslations("Settings");
  const org = resolveAppTenant();
  const username = useUsername() ?? "";
  const errorText = useErrorText();
  const { settings, isLoading: settingsLoading, loadError, refetch: readSettings } = useOrgSettings<OrgSettings & PlatformSetup>();
  const { data, isLoading, isError, refetch } = useGetMentorsQuery({ org, username, limit: 100 }, { skip: !username });
  const mentors = ((data as { results?: Mentor[] } | undefined)?.results ?? []).filter((m): m is Required<Mentor> => !!m.unique_id);
  const base = settings.builderAgentId;
  const ordered = [...mentors.filter((m) => m.unique_id === base), ...mentors.filter((m) => m.unique_id !== base)];
  const [picked, setPicked] = useState<string | null>(null);
  const agent = picked ?? ordered[0]?.unique_id ?? null;

  // Base's agent comes first, so which it is must be known (NAV-07).
  if (isError || loadError)
    return (
      <div role="alert" className="mx-4 mt-1 flex items-center justify-between gap-3 rounded-lg border border-gray-200 bg-white px-4 py-3 text-sm md:mx-8">
        <span>{loadError ? `${st("loadFailed")} ${errorText(loadError)}` : t("loadFailed")}</span>
        <Button variant="outline" size="sm" onClick={() => void (loadError ? readSettings() : refetch())}>
          {t("retry")}
        </Button>
      </div>
    );
  if (isLoading || settingsLoading || !username) return null;
  if (!agent) return <EmptyState title={t("none")} className="m-4 md:m-6" />;
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-auto px-4 pt-1 pb-6 md:px-8">
      <label className="flex items-center gap-2 text-sm text-gray-700">
        {t("agent")}
        <select
          value={agent}
          onChange={(e) => setPicked(e.target.value)}
          className="h-8 rounded-lg border border-gray-200 bg-white px-2 text-sm text-gray-900"
        >
          {ordered.map((m) => (
            <option key={m.unique_id} value={m.unique_id}>
              {m.name || m.unique_id}
            </option>
          ))}
        </select>
      </label>
      <AgentSettingsProvider key={agent} tenantKey={org} mentorId={agent} username={username} enableRBAC={false} userIsStudent={false} dmUrl={config.dmUrl()}>
        <AgentTasksTab />
      </AgentSettingsProvider>
    </div>
  );
}
