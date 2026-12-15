import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { SettingsPage } from "@/components/settings/settings-page";
import { SECTIONS, type Section } from "@/lib/base/settings-sections";

type Props = { params: Promise<{ section?: string[] }> };

// `/settings` itself is redirected to its first section in next.config.ts.
async function sectionOf(params: Props["params"]): Promise<Section> {
  const { section = [SECTIONS[0]] } = await params;
  if (section.length !== 1 || !SECTIONS.includes(section[0] as Section)) notFound();
  return section[0] as Section;
}

/** Each section under its own title, "Audit log · Settings · Base" (SET-01). */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getTranslations("Settings");
  return { title: `${t(`sections.${await sectionOf(params)}`)} · ${t("title")}` };
}

export default async function Settings({ params }: Props) {
  return <SettingsPage section={await sectionOf(params)} />;
}
