"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Lock } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import { openOrganizationChooser } from "@/lib/iblai/platform-switch";
import { isTenantAdmin, resolveAppTenant } from "@/lib/iblai/tenant";

/**
 * Shows its children to an admin of the platform in the URL; a member sees why
 * building there needs an admin, with the way to another platform (FR-023, LOOK-12). The UI
 * only hides: the platform refuses a member's reads and writes itself (research.md R-B1, R-D1).
 */
export function AdminOnly({ children }: { children: ReactNode }) {
  const t = useTranslations("AdminOnly");
  if (isTenantAdmin()) return <>{children}</>;
  return (
    <EmptyState
      icon={<Lock />}
      title={t("title")}
      description={t("description")}
      action={
        <Button variant="outline" size="sm" onClick={() => openOrganizationChooser(resolveAppTenant())}>
          {t("choose")}
        </Button>
      }
    />
  );
}
