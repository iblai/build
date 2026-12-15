"use client";

import Link from "next/link";
import { useFormatter, useNow, useTranslations } from "next-intl";
import { platformPath } from "@/lib/iblai/tenant";
import { useErrorText } from "@/components/platform/use-error-text";
import type { ProjectSummary } from "@/lib/base/list";
import { DARK_INK, monogram } from "@/lib/base/monogram";
import { StatePill } from "./state-pill";

/** A project at a glance, one line of a `ProjectRows` list: its picture, name, state, version and address, and when (spec 006 DENSE-01). */
export function ProjectRow({ summary, showOwner = false }: { summary: ProjectSummary; showOwner?: boolean }) {
  const t = useTranslations("Projects");
  const format = useFormatter();
  const now = useNow({ updateInterval: 60_000 });
  const errorText = useErrorText();
  const { row, detail, latest, state, problem } = summary;
  const why = state === "unreadable" ? errorText(problem) : null;
  const tile = monogram(row.name, row.id);
  const address = detail?.published?.siteUrl.replace(/^https?:\/\//, "").replace(/\/$/, "");
  const when = format.relativeTime(new Date(latest?.at ?? row.created_at), now);

  return (
    <Link
      href={platformPath(`/projects/${row.id}`)}
      className="flex min-h-14 items-center gap-3 px-3 py-2.5 transition-colors hover:bg-gray-50 focus-visible:bg-gray-50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0058cc] focus-visible:outline-none"
    >
      <span
        aria-hidden
        className="flex size-9 shrink-0 items-center justify-center rounded-lg text-[13px] font-semibold"
        style={{ background: tile.colour, color: tile.ink === "white" ? "#ffffff" : DARK_INK }}
      >
        {tile.initials}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5 sm:flex-row sm:items-center sm:gap-3">
        <span className="flex min-w-0 items-center gap-2 sm:flex-1">
          <span title={row.name} className="truncate text-sm font-medium text-gray-900">
            {row.name}
          </span>
          <StatePill state={state} />
        </span>
        <span className="flex min-w-0 items-center gap-2 text-xs text-gray-500 sm:shrink-0">
          {why ? (
            <span title={why} className="truncate sm:max-w-72">
              {why}
            </span>
          ) : null}
          {latest ? <span>{t("version", { n: latest.n })}</span> : null}
          {address ? <span className="truncate sm:max-w-48">{address}</span> : null}
          {showOwner ? <span className="truncate">{t("startedBy", { owner: row.owner_username })}</span> : null}
          <span className="shrink-0 tabular-nums">{when}</span>
        </span>
      </span>
    </Link>
  );
}

/** The rows as one card, hairlines between them. */
export const ROWS = "base-card divide-y divide-gray-100 overflow-hidden";
