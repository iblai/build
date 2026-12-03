"use client";

import Link from "next/link";
import { useFormatter, useNow, useTranslations } from "next-intl";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import { platformPath } from "@/lib/iblai/tenant";
import type { ProjectSummary } from "@/lib/base/list";

/**
 * Every project on the platform, most recently worked on first: its name, its latest version and
 * when, who started it and its state; the next page on request (PROJ-01 to PROJ-04, PROJ-07).
 */
export function ProjectList({
  summaries,
  more,
  loadingMore,
  error,
  onRetry,
  onMore,
}: {
  /** Null until the first page loads. */
  summaries: ProjectSummary[] | null;
  more: boolean;
  loadingMore: boolean;
  /** A failed load, already in Base's words: named with a retry, never an empty list. */
  error: string | null;
  onRetry: () => void;
  onMore: () => void;
}) {
  const t = useTranslations("Projects");
  const format = useFormatter();
  const now = useNow({ updateInterval: 60_000 });

  return (
    <section aria-labelledby="projects-list" className="flex flex-col gap-3">
      <h2 id="projects-list" className="text-sm font-medium text-gray-900">
        {t("listTitle")}
      </h2>
      {error && !summaries?.length ? (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-lg border border-gray-200 bg-white px-4 py-3 text-sm">
          <span>
            {t("loadFailed")} {error}
          </span>
          <Button variant="outline" size="sm" onClick={onRetry}>
            {t("retry")}
          </Button>
        </div>
      ) : summaries === null ? null : summaries.length === 0 ? (
        <EmptyState title={t("noneTitle")} description={t("noneDescription")} className="py-10" />
      ) : (
        <>
          <ul className="divide-y divide-gray-100 overflow-hidden rounded-xl border border-[var(--border-color,#e5e7eb)] bg-white">
            {summaries.map(({ row, latest, state }) => (
              <li key={row.id}>
                <Link
                  href={platformPath(`/projects/${row.id}`)}
                  className="flex items-start justify-between gap-4 px-4 py-3 hover:bg-gray-50 focus-visible:bg-gray-50 focus-visible:outline-none"
                >
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="truncate text-sm font-medium text-gray-900">{row.name}</span>
                    <span className="text-xs text-muted-foreground">
                      {latest
                        ? t("latest", { n: latest.n, when: format.relativeTime(new Date(latest.at), now) })
                        : t("noVersion", { when: format.relativeTime(new Date(row.created_at), now) })}
                      {" · "}
                      {t("startedBy", { owner: row.owner_username })}
                    </span>
                  </span>
                  <span className="shrink-0 text-xs text-gray-500">{t(`states.${state}`)}</span>
                </Link>
              </li>
            ))}
          </ul>
          {error ? (
            <div role="alert" className="flex items-center justify-between gap-3 text-sm text-gray-700">
              <span>
                {t("moreFailed")} {error}
              </span>
              <Button variant="outline" size="sm" onClick={onMore}>
                {t("retry")}
              </Button>
            </div>
          ) : more ? (
            <div className="flex justify-center">
              <Button variant="outline" size="sm" disabled={loadingMore} onClick={onMore}>
                {loadingMore ? t("loadingMore") : t("more")}
              </Button>
            </div>
          ) : null}
        </>
      )}
    </section>
  );
}
