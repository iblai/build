import type { Metadata } from "next";
import { PageFrame } from "@/components/page-frame";

export const metadata: Metadata = { title: "Organization" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return <PageFrame page="organization">{children}</PageFrame>;
}
