import type { Metadata } from "next";

// Until the project's own name: the workspace sets it once it loads (LOOK-20).
export const metadata: Metadata = { title: "Project" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
