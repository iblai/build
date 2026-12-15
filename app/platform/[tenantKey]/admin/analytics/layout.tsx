import type { Metadata } from "next";
import { AnalyticsShell } from "./analytics-shell";
import { PageFrame } from "@/components/page-frame";

export const metadata: Metadata = { title: "Analytics" };

export default function AdminAnalyticsLayout({ children }: { children: React.ReactNode }) {
  return (
    <PageFrame page="analytics">
      <AnalyticsShell>{children}</AnalyticsShell>
    </PageFrame>
  );
}
