"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { BarChart3, Bell, Brain, Building2, CreditCard, UserRound, Wallet } from "lucide-react";
import { PageHeader } from "@/components/page-header";

const ICONS = {
  profile: UserRound,
  account: Building2,
  notifications: Bell,
  billing: CreditCard,
  memory: Brain,
  organization: Wallet,
  analytics: BarChart3,
};

export type FramedPage = keyof typeof ICONS;

/** A page hosting an SDK panel: Base's header above, the panel full width under it (spec 003 LOOK-13, LOOK-15). */
export function PageFrame({ page, children }: { page: FramedPage; children: ReactNode }) {
  const t = useTranslations("Pages");
  const Icon = ICONS[page];
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <PageHeader icon={<Icon />} title={t(`${page}.title`)} description={t(`${page}.description`)} />
      <div className="flex min-h-0 flex-1 flex-col">{children}</div>
    </div>
  );
}
