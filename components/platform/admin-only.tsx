"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { EmptyState } from "@/components/empty-state";
import { isTenantAdmin } from "@/lib/iblai/tenant";

/**
 * Shows its children to an admin of the platform in the URL; a member sees why
 * building there needs an admin (FR-023). The UI only hides: the platform refuses
 * a member's reads and writes itself (research.md R-B1, R-D1).
 */
export function AdminOnly({ children }: { children: ReactNode }) {
  const t = useTranslations("AdminOnly");
  if (isTenantAdmin()) return <>{children}</>;
  return <EmptyState title={t("title")} description={t("description")} />;
}
