"use client";

import { useTranslations } from "next-intl";
import type { Template } from "@/lib/base/templates";

/** A template: its cover, name and summary, which name the card; the whole card starts a project from it (TPL-03, spec 005 POLISH-08). */
export function TemplateCard({ template, disabled, onPick }: { template: Template; disabled?: boolean; onPick: (t: Template) => void }) {
  const t = useTranslations("Templates");
  const Icon = template.icon;
  const name = t(`items.${template.id}.name`);
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => onPick(template)}
      className="base-card base-card-lift flex h-full w-full flex-col items-stretch overflow-hidden text-left focus-visible:ring-2 focus-visible:ring-[#0058cc] focus-visible:outline-none disabled:opacity-60"
    >
      <span
        aria-hidden
        className="flex h-14 shrink-0 items-center justify-center text-white"
        style={{ backgroundImage: `linear-gradient(135deg, ${template.cover[0]}, ${template.cover[1]})` }}
      >
        <Icon className="size-6" strokeWidth={1.75} />
      </span>
      <span className="flex flex-col gap-0.5 px-3 py-2.5">
        <span className="text-sm font-medium text-gray-900">{name}</span>
        <span className="line-clamp-2 text-xs text-muted-foreground">{t(`items.${template.id}.summary`)}</span>
      </span>
    </button>
  );
}
