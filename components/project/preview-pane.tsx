"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ExternalLink, History } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import type { Hosted } from "@/lib/base/projects";
import type { PreviewProblem, Version } from "@/lib/base/versions";
import { VersionList } from "./version-list";

/** Failures the agent can fix in the app's files; hosting's own are tried again (FR-006). */
const AGENT_FIXES = new Set<PreviewProblem>(["build", "tooLarge", "missing"]);

/**
 * The latest ready version, framed at the project's preview address, which anyone with it can
 * open (FR-005, FR-015). A newer version shows as preparing or failed without replacing it.
 */
export function PreviewPane({
  name,
  preview,
  versions,
  latestReadyVersion,
  owner,
  onFix,
  onRetry,
}: {
  name: string;
  preview: Hosted | null;
  versions: Version[];
  latestReadyVersion: number | null;
  owner: boolean;
  onFix: (version: Version) => void;
  onRetry: (version: Version) => void;
}) {
  const t = useTranslations("Preview");
  const list = useTranslations("Versions");
  const ready = versions.find((v) => v.n === latestReadyVersion) ?? null;
  const newest = versions.at(-1) ?? null;
  const newer = newest && newest.n !== ready?.n ? newest : null;

  // A screen reader hears a version become ready, not the one that was ready on arrival (BUILD-02).
  const [announce, setAnnounce] = useState("");
  const first = useRef(latestReadyVersion);
  useEffect(() => {
    if (latestReadyVersion !== null && latestReadyVersion !== first.current) setAnnounce(t("announce", { n: latestReadyVersion }));
  }, [latestReadyVersion, t]);

  const failure = newer?.preview.status === "failed" ? newer : null;
  return (
    <div className="flex min-h-0 flex-1 flex-col bg-[var(--sidebar-bg,#fafbfc)]">
      <div className="flex min-h-11 shrink-0 flex-wrap items-center gap-x-3 gap-y-1 border-b border-[var(--border-color,#e5e7eb)] bg-white px-4 py-2 text-sm">
        {ready ? <span className="font-medium text-gray-900">{t("version", { n: ready.n })}</span> : null}
        {newer?.preview.status === "preparing" ? <span className="text-gray-500">{t("preparing", { n: newer.n })}</span> : null}
        {preview && ready ? (
          <span className="flex min-w-0 items-center gap-1.5 text-gray-500">
            <a href={preview.siteUrl} target="_blank" rel="noreferrer" className="inline-flex min-w-0 items-center gap-1 text-[#0058cc] hover:underline">
              <span className="truncate">{preview.siteUrl.replace(/^https:\/\//, "")}</span>
              <ExternalLink className="size-3.5 shrink-0" aria-hidden />
              <span className="sr-only">{t("open")}</span>
            </a>
            <span className="text-xs">{t("public")}</span>
          </span>
        ) : null}
        {versions.length ? (
          <Sheet>
            <SheetTrigger render={<Button variant="ghost" size="sm" className="ml-auto" />}>
              <History aria-hidden />
              {list("open", { count: versions.length })}
            </SheetTrigger>
            <SheetContent>
              <SheetHeader>
                <SheetTitle>{list("title")}</SheetTitle>
              </SheetHeader>
              <VersionList versions={versions} />
            </SheetContent>
          </Sheet>
        ) : null}
      </div>
      {failure ? (
        <div role="alert" className="flex shrink-0 flex-col gap-2 border-b border-[var(--border-color,#e5e7eb)] bg-white px-4 py-3 text-sm text-gray-700">
          <div className="flex flex-wrap items-center gap-3">
            <span>
              {t("failed", { n: failure.n, reason: t(`reasons.${failure.preview.error ?? "build"}`) })}
              {failure.preview.detail ? ` ${failure.preview.detail}` : null}
            </span>
            {owner ? (
              <Button variant="outline" size="sm" className="ml-auto" onClick={() => (AGENT_FIXES.has(failure.preview.error ?? "build") ? onFix(failure) : onRetry(failure))}>
                {AGENT_FIXES.has(failure.preview.error ?? "build") ? t("fix") : t("retry")}
              </Button>
            ) : null}
          </div>
          {failure.preview.logTail ? (
            <details>
              <summary className="cursor-pointer text-xs text-gray-500">{t("lines")}</summary>
              <pre className="mt-2 max-h-48 overflow-auto rounded-md bg-gray-50 p-2 text-xs whitespace-pre-wrap text-gray-700">{failure.preview.logTail}</pre>
            </details>
          ) : null}
        </div>
      ) : null}
      <div className="flex min-h-0 flex-1 flex-col p-3">
        {ready && preview ? (
          <iframe
            key={ready.n}
            src={preview.siteUrl}
            title={t("frame", { name })}
            className="size-full flex-1 rounded-lg border border-[var(--border-color,#e5e7eb)] bg-white"
          />
        ) : (
          <EmptyState title={t("emptyTitle")} description={t("emptyDescription")} />
        )}
      </div>
      <p className="sr-only" aria-live="polite">
        {announce}
      </p>
    </div>
  );
}
