"use client";

import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import type { ProjectState } from "@/lib/base/list";
import { tone, type Tone } from "@/lib/base/state-tone";

const PILL: Record<Tone, string> = {
  green: "bg-emerald-50 text-emerald-800 [--dot:#10b981]",
  blue: "bg-[#eef6fc] text-[#004499] [--dot:#0058cc]",
  red: "bg-red-50 text-red-800 [--dot:#ef4444]",
  amber: "bg-amber-50 text-amber-800 [--dot:#f59e0b]",
  grey: "bg-gray-100 text-gray-700 [--dot:#9ca3af]",
};

/** A project's state, its colour by meaning and always its words (spec 006 DENSE-02). */
export function StatePill({ state, className }: { state: ProjectState; className?: string }) {
  const t = useTranslations("Projects");
  const kind = tone(state);
  return (
    <span data-tone={kind} className={cn("inline-flex shrink-0 items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-medium whitespace-nowrap", PILL[kind], className)}>
      <span aria-hidden className={cn("size-1.5 rounded-full bg-[var(--dot)]", kind === "blue" && "motion-safe:animate-pulse")} />
      {t(`states.${state}`)}
    </span>
  );
}
