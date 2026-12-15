"use client";

import { FolderOpen, Sparkles, Users } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { ButtonBusy } from "@/components/busy";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { EmptyState } from "@/components/empty-state";
import { Button, buttonVariants } from "@/components/ui/button";
import { platformPath } from "@/lib/iblai/tenant";
import type { ProjectSummary } from "@/lib/base/list";
import { ProjectRow, ROWS } from "./project-row";

/**
 * Every project on the platform, most recently worked on first: its name, its latest version and
 * when, who started it and its state; the next page on request (PROJ-01 to PROJ-04, PROJ-07).
 */
export function ProjectList({
  summaries,
  owner,
  othersExist,
  onShowShared,
  more,
  loadingMore,
  error,
  onRetry,
  onMore,
}: {
  /** Null until the first page loads. */
  summaries: ProjectSummary[] | null;
  /** Which of the platform's projects show: the builder's own, or those others started (FIND-02). */
  owner: "mine" | "shared";
  /** Others' projects exist while none of the builder's own do (FIND-03). */
  othersExist: boolean;
  onShowShared: () => void;
  more: boolean;
  loadingMore: boolean;
  /** A failed load, already in Base's words: named with a retry, never an empty list. */
  error: string | null;
  onRetry: () => void;
  onMore: () => void;
}) {
  const t = useTranslations("Projects");

  return (
    <section aria-labelledby="projects-list" className="flex flex-col gap-2">
      <h2 id="projects-list" className="sr-only">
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
      ) : summaries === null ? (
        <div className={ROWS}>
          {/* Each placeholder is a row's shape: its picture, name and detail line (spec 005 POLISH-09). */}
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex min-h-14 items-center gap-3 px-3 py-2.5">
              <Skeleton className="size-9 shrink-0 rounded-lg bg-gray-100" />
              <span className="flex flex-1 flex-col gap-1.5">
                <Skeleton className="h-3.5 w-2/5 bg-gray-100" />
                <Skeleton className="h-3 w-1/4 bg-gray-100" />
              </span>
            </div>
          ))}
        </div>
      ) : summaries.length === 0 && !more ? (
        owner === "shared" ? (
          <EmptyState icon={<Users />} title={t("noneShared")} description={t("noneSharedDescription")} className="py-10" />
        ) : othersExist ? (
          <EmptyState
            icon={<FolderOpen />}
            title={t("noneMine")}
            description={t("noneMineDescription")}
            action={
              <Button variant="outline" size="sm" onClick={onShowShared}>
                {t("shared")}
              </Button>
            }
            className="py-10"
          />
        ) : (
          <EmptyState
            icon={<Sparkles />}
            title={t("noneTitle")}
            description={t("noneDescription")}
            action={
              <Link href={`${platformPath()}?new=1`} className={buttonVariants({ size: "sm", className: "base-button" })}>
                {t("newProject")}
              </Link>
            }
            className="py-10"
          />
        )
      ) : (
        <>
          {summaries.length ? (
            <ul className={ROWS}>
              {summaries.map((summary) => (
                <li key={summary.row.id}>
                  <ProjectRow summary={summary} showOwner={owner === "shared"} />
                </li>
              ))}
            </ul>
          ) : (
            // The platform's newest held none of this tab's, and it has more: never "none" before the list ends.
            <p className="py-6 text-center text-sm text-muted-foreground">{t("lookFurther")}</p>
          )}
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
                <ButtonBusy busy={loadingMore} label={t("more")} busyLabel={t("loadingMore")} />
              </Button>
            </div>
          ) : null}
        </>
      )}
    </section>
  );
}
