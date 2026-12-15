import type { Metadata } from "next";
import { PageFrame } from "@/components/page-frame";

export const metadata: Metadata = { title: "Memory" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return <PageFrame page="memory">{children}</PageFrame>;
}
