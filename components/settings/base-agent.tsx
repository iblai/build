"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { useMentorSettings, useUsername } from "@iblai/iblai-js/web-utils";
import { AgentSettingsProvider } from "@iblai/iblai-js/web-containers/next";
import { EmptyState } from "@/components/empty-state";
import { useErrorText } from "@/components/platform/use-error-text";
import { Button } from "@/components/ui/button";
import config from "@/lib/iblai/config";
import { useOrgSettings, type OrgSettings } from "@/lib/iblai/metadata";
import { resolveAppTenant } from "@/lib/iblai/tenant";
import { dmFetch } from "@/lib/base/dm";
import type { PlatformSetup } from "@/lib/base/setup";

/** The platform resources a tab's controls ask leave for, given the agent's own id on the platform. */
export type Resources = (agentDbId: number) => string[];

/** A read that failed, in Base's words, with a retry. */
function Failed({ what, error, onRetry }: { what: string; error: unknown; onRetry: () => void }) {
  const t = useTranslations("Settings");
  const errorText = useErrorText();
  return (
    <div role="alert" className="flex items-center justify-between gap-3 rounded-lg border border-gray-200 bg-white px-4 py-3 text-sm">
      <span>
        {what} {errorText(error)}
      </span>
      <Button variant="outline" size="sm" onClick={onRetry}>
        {t("retry")}
      </Button>
    </div>
  );
}

/**
 * The SDK's agent tabs on Base's agent; before Base is set up, says how it gets set up, and a failed read of
 * the platform's settings is named (NAV-07). `resources` are checked with the platform and handed to the SDK,
 * whose tabs hide a control it has no grant for (CONN-06).
 */
export function BaseAgentSettings({ resources, children }: { resources?: Resources; children: ReactNode }) {
  const t = useTranslations("Settings");
  const { settings, isLoading, loadError, refetch } = useOrgSettings<OrgSettings & PlatformSetup>();
  const agentId = settings.builderAgentId;
  if (loadError) return <Failed what={t("loadFailed")} error={loadError} onRetry={() => void refetch()} />;
  if (isLoading) return null;
  if (!agentId) return <EmptyState title={t("noAgent")} />;
  return (
    <Frame agentId={agentId} resources={resources}>
      {children}
    </Frame>
  );
}

function Frame({ agentId, resources, children }: { agentId: string; resources?: Resources; children: ReactNode }) {
  const t = useTranslations("Settings");
  const org = resolveAppTenant();
  const username = useUsername() ?? "";
  const { mentorDbId } = useMentorSettings({ mentorId: agentId, tenantKey: org }).data;
  const [grants, setGrants] = useState<object>({});
  const [failure, setFailure] = useState<unknown>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!resources || !mentorDbId) return;
    let live = true;
    dmFetch<object>("/api/core/rbac/permissions/check/", { json: { platform_key: org, resources: resources(mentorDbId) } }).then(
      (answer) => {
        if (!live) return;
        setGrants(answer ?? {});
        setFailure(null);
      },
      (error: unknown) => {
        if (live) setFailure(error);
      },
    );
    return () => {
      live = false;
    };
  }, [resources, mentorDbId, org, attempt]);

  return (
    <AgentSettingsProvider tenantKey={org} mentorId={agentId} username={username} enableRBAC={false} rbacPermissions={grants} userIsStudent={false} dmUrl={config.dmUrl()}>
      {failure ? <Failed what={t("grantsFailed")} error={failure} onRetry={() => setAttempt((n) => n + 1)} /> : null}
      {children}
    </AgentSettingsProvider>
  );
}
