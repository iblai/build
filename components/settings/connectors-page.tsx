"use client";

import { useTranslations } from "next-intl";
import { Plug } from "lucide-react";
import { McpTab } from "@iblai/iblai-js/web-containers/next";
import { PageHeader } from "@/components/page-header";
import { AdminOnly } from "@/components/platform/admin-only";
import { BaseAgentSettings, type Resources } from "@/components/settings/base-agent";

/** What the SDK's tab checks before it offers Add Connector (CONN-06). */
const CONNECTORS: Resources = (agentDbId) => ["/mcpservers/", `/mentors/${agentDbId}/mcpservers/`];

/** The platform's connectors through the SDK's MCP tab on Base's agent (CONN-01 to CONN-09). */
export function ConnectorsPage() {
  const t = useTranslations("Connectors");
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <PageHeader icon={<Plug />} title={t("title")} description={t("description")} />
      <AdminOnly>
        <div className="flex min-h-0 flex-1 flex-col overflow-auto px-4 pt-1 pb-6 md:px-8">
          <BaseAgentSettings resources={CONNECTORS}>
            <McpTab />
          </BaseAgentSettings>
        </div>
      </AdminOnly>
    </div>
  );
}
