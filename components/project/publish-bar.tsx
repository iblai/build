"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { slugFrom } from "@/lib/base/names";
import type { Hosted, Published } from "@/lib/base/projects";
import { PublishDialog } from "./publish-dialog";
import { TakeDownDialog } from "./take-down-dialog";

const host = (url: string) => url.replace(/^https:\/\//, "").replace(/\/$/, "");

/** The address's zone, read off the preview's: `<subdomain>.<zone>`. */
const zoneOf = (preview: Hosted) => host(preview.siteUrl).slice(preview.subdomain.length + 1);

/** A suggestion from the project's name that fits one DNS label (PUB-01). */
const suggest = (name: string) => slugFrom(name).slice(0, 63).replace(/-+$/, "") || "app";

/**
 * Publishing, as the preview pane shows it: Publish for a ready version, the live address with
 * its version, changes not published when a newer version is ready, and taking it down (US2).
 */
export function PublishBar({
  name,
  preview,
  published,
  latestReadyVersion,
  owner,
  publishing,
  error,
  onPublish,
  onTakeDown,
}: {
  name: string;
  preview: Hosted | null;
  published: Published | null;
  latestReadyVersion: number | null;
  owner: boolean;
  /** The version being published, while a publish runs. */
  publishing: number | null;
  error: unknown;
  onPublish: (subdomain: string) => void;
  onTakeDown: () => Promise<void>;
}) {
  const t = useTranslations("Publish");
  const [publishOpen, setPublishOpen] = useState(false);
  // The address being taken down: the confirmation stays until the platform holds the result,
  // though the app reads as unpublished as soon as the take-down starts.
  const [takingDown, setTakingDown] = useState<string | null>(null);
  if (!preview || latestReadyVersion === null) return null;
  const confirmation =
    owner && takingDown ? (
      <TakeDownDialog open onOpenChange={(open) => !open && setTakingDown(null)} name={name} address={takingDown} onConfirm={onTakeDown} />
    ) : null;

  const version = publishing ?? latestReadyVersion;
  const behind = !!published && published.version < latestReadyVersion;
  const dialog = owner ? (
    <PublishDialog
      key={published ? "changes" : "first"}
      open={publishOpen}
      onOpenChange={setPublishOpen}
      name={name}
      version={version}
      zone={zoneOf(preview)}
      suggestion={suggest(name)}
      published={published}
      publishing={publishing !== null}
      error={error}
      onPublish={onPublish}
    />
  ) : null;

  if (!published) {
    return owner ? (
      <>
        <Button size="sm" onClick={() => setPublishOpen(true)}>
          {t("publish")}
        </Button>
        {dialog}
        {confirmation}
      </>
    ) : null;
  }

  return (
    <div className="flex w-full flex-wrap items-center gap-x-3 gap-y-1 text-sm">
      <span className="text-gray-500">{t("live")}</span>
      <a href={published.siteUrl} target="_blank" rel="noreferrer" className="inline-flex min-w-0 items-center gap-1 text-[#0058cc] hover:underline">
        <span className="truncate">{host(published.siteUrl)}</span>
        <ExternalLink className="size-3.5 shrink-0" aria-hidden />
      </a>
      <span className="text-gray-500">{t("liveVersion", { n: published.version })}</span>
      {behind ? <span className="text-gray-700">{t("behind")}</span> : null}
      {owner ? (
        <span className="ml-auto flex items-center gap-2">
          {behind || publishing !== null ? (
            <Button size="sm" variant="outline" onClick={() => setPublishOpen(true)}>
              {t("publishChanges")}
            </Button>
          ) : null}
          <Button size="sm" variant="ghost" disabled={publishing !== null} onClick={() => setTakingDown(host(published.siteUrl))}>
            {t("takeDown")}
          </Button>
        </span>
      ) : null}
      {dialog}
      {confirmation}
    </div>
  );
}
