import type { Metadata } from "next";
import { AutomationsPage } from "@/components/settings/automations-page";

export const metadata: Metadata = { title: "Automations" };

export default function Automations() {
  return <AutomationsPage />;
}
