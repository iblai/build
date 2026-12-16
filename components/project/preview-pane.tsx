"use client";

import { Busy } from "@/components/busy";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { ExternalLink, History, LogIn } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { LoadingScreen } from "@/components/loading-screen";
import { Button, buttonVariants } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import type { Hosted } from "@/lib/base/projects";
import type { PreviewProblem, Version } from "@/lib/base/versions";
import { VersionList } from "./version-list";
import { PreviewToolbar, WIDTHS, type Width } from "./preview-toolbar";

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
  stalled = null,
  publish,
  readPages,
}: {
  name: string;
  preview: Hosted | null;
  versions: Version[];
  latestReadyVersion: number | null;
  owner: boolean;
  onFix: (version: Version) => void;
  onRetry: (version: Version) => void;
  /** A version whose preparation a passing platform failure stopped, in Base's words (PREV-06). */
  stalled?: { n: number; text: string } | null;
  /** Publishing's controls, last in the toolbar (US2). */
  publish?: ReactNode;
  /** A version's pages, read from its archive by its id (PREV-02). */
  readPages?: (artifactId: number) => Promise<string[]>;
}) {
  const t = useTranslations("Preview");
  const list = useTranslations("Versions");
  const errors = useTranslations("Errors");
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
  const stall = stalled ? (versions.find((v) => v.n === stalled.n && v.preview.status === "preparing") ?? null) : null;
  const preparing = newer?.preview.status === "preparing" && newer.n !== stall?.n ? newer : null;

  // How the builder looks at the ready version: width, page, reloads, and whether it asked to sign in.
  const [width, setWidth] = useState<Width>("desktop");
  const [path, setPath] = useState("/");
  const [reloads, setReloads] = useState(0);
  const [signIn, setSignIn] = useState(false);
  const [pages, setPages] = useState<string[] | null>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const site = preview?.siteUrl.replace(/\/$/, "") ?? "";
  const href = `${site}${path}`;

  const artifactId = ready?.artifactId ?? null;
  useEffect(() => {
    setPages(null);
    if (artifactId === null || !readPages) return;
    let current = true;
    // A version whose pages cannot be read still opens at any typed path.
    readPages(artifactId)
      .then((found) => current && setPages(found))
      .catch(() => current && setPages(["/"]));
    return () => {
      current = false;
    };
  }, [artifactId, readPages]);

  // The SDK in a frame cannot sign in; it asks its parent instead (research.md R-A4; FR-014).
  useEffect(() => {
    if (!site) return;
    const origin = new URL(site).origin;
    const listen = (event: MessageEvent) => {
      if (event.source === frame.current?.contentWindow && event.origin === origin && (event.data as { authExpired?: unknown } | null)?.authExpired === true) setSignIn(true);
    };
    window.addEventListener("message", listen);
    return () => window.removeEventListener("message", listen);
  }, [site]);
  useEffect(() => setSignIn(false), [ready?.n, path, reloads]);
  return (
    <div className="flex min-h-0 flex-1 flex-col bg-[var(--sidebar-bg,#fafbfc)]">
      <div className="flex min-h-11 shrink-0 flex-wrap items-center gap-x-3 gap-y-1 border-b border-[var(--border-color,#e5e7eb)] bg-white/75 px-4 py-2 text-sm backdrop-blur-md md:pr-8">
        {ready ? <span className="font-medium text-gray-900">{t("version", { n: ready.n })}</span> : null}
        {preparing ? <Busy label={t("preparing", { n: preparing.n })} /> : null}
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
        {publish}
      </div>
      {stall ? (
        <div role="alert" className="flex shrink-0 flex-wrap items-center gap-3 border-b border-[var(--border-color,#e5e7eb)] bg-white px-4 py-3 text-sm text-gray-700 md:pr-8">
          <span>{t("stalled", { n: stall.n, reason: stalled!.text })}</span>
          {owner ? (
            <Button variant="outline" size="sm" className="ml-auto" onClick={() => onRetry(stall)}>
              {t("retry")}
            </Button>
          ) : null}
        </div>
      ) : null}
      {failure ? (
        <div role="alert" className="flex shrink-0 flex-col gap-2 border-b border-[var(--border-color,#e5e7eb)] bg-white px-4 py-3 text-sm text-gray-700 md:pr-8">
          <div className="flex flex-wrap items-center gap-3">
            <span>
              {t("failed", { n: failure.n, reason: t(`reasons.${failure.preview.error ?? "build"}`) })}
              {/* A refusal without hosting's words carries Base's name for it, never shown bare (PREV-06). */}
              {failure.preview.detail ? ` ${errors.has(failure.preview.detail) ? errors(failure.preview.detail) : failure.preview.detail}` : null}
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
      <div className="flex min-h-0 flex-1 flex-col px-4 py-3 md:pr-8">
        {ready && preview ? (
          <>
            <PreviewToolbar
              width={width}
              onWidth={setWidth}
              path={path}
              onPath={setPath}
              pages={pages}
              onRefresh={() => setReloads((n) => n + 1)}
              href={href}
            />
            {/* A tablet or phone width is that width exactly, scrolled sideways in a narrower pane. */}
            <div className="flex min-h-0 flex-1 overflow-x-auto">
              <div
                data-testid="preview-viewport"
                className="mx-auto flex h-full min-h-0 shrink-0 flex-col"
                style={{ width: WIDTHS[width] ?? "100%" }}
              >
              {signIn ? (
                <div className="base-card flex size-full flex-1 flex-col items-center justify-center gap-3 p-6 text-center text-sm text-gray-700">
                  <p>{t("signIn")}</p>
                  <a href={href} target="_blank" rel="noreferrer" className={buttonVariants({ variant: "outline", size: "sm" })}>
                    <LogIn aria-hidden />
                    {t("openToSignIn")}
                  </a>
                </div>
              ) : null}
              {/* Kept while the notice shows: a page, width or refresh reloads it, and it may ask again. */}
              <iframe
                ref={frame}
                key={`${ready.n}:${path}:${reloads}`}
                src={href}
                title={t("frame", { name })}
                hidden={signIn}
                className="base-card size-full flex-1 shadow-[0_12px_40px_-16px_rgba(0,88,204,0.3)]"
              />
              </div>
            </div>
          </>
        ) : preparing ? (
          // Nothing ready and a version on its way: the wait, never "No version yet" (PREV-07).
          <LoadingScreen className="min-h-0 flex-1" />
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
