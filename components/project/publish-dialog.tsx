"use client";

import { useId, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useErrorText } from "@/components/platform/use-error-text";
import { ArchiveProblem } from "@/lib/base/artifacts";
import { AddressProblem } from "@/lib/base/hosting";
import { subdomainProblem } from "@/lib/base/names";
import { PublishBusy, PublishFailed } from "@/lib/base/publish";
import type { Published } from "@/lib/base/projects";

const host = (url: string) => url.replace(/^https:\/\//, "").replace(/\/$/, "");

/**
 * Publishing a version: the first time, the address, suggested from the project's name and
 * checked beside the field; then progress, and the app live at its address (PUB-01 to PUB-04,
 * PUB-07, PUB-08). The publish itself belongs to the page, so closing this keeps it going.
 */
export function PublishDialog({
  open,
  onOpenChange,
  name,
  version,
  zone,
  suggestion,
  published,
  publishing,
  error,
  onPublish,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  name: string;
  /** The version this publish puts live: the newest ready one. */
  version: number;
  /** The hosting zone the address is a label of, such as `iblai.me`. */
  zone: string;
  suggestion: string;
  published: Published | null;
  publishing: boolean;
  /** How the last publish ended, if it failed. */
  error: unknown;
  onPublish: (subdomain: string) => void;
}) {
  const t = useTranslations("Publish");
  const reasons = useTranslations("Preview");
  const errorText = useErrorText();
  const id = useId();
  const [address, setAddress] = useState(suggestion);
  const [problem, setProblem] = useState("");
  const done = !publishing && !error && published?.version === version;

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (publishing) return;
    if (!published) {
      const found = subdomainProblem(address);
      if (found) return setProblem(t(`problems.${found}`));
    }
    setProblem("");
    onPublish(address);
  };

  // The last failure, in Base's words: the address's beside the field, the rest under it.
  const field = problem || (error instanceof AddressProblem ? t(`problems.${error.reason}`) : "");
  const failed =
    error instanceof PublishBusy
      ? t("busy")
      : error instanceof PublishFailed || error instanceof ArchiveProblem
        ? published
          ? t("failedLater", {
              n: version,
              reason: reasons(`reasons.${error instanceof PublishFailed ? (error.result.error ?? "build") : error.reason}`),
              address: host(published.siteUrl),
              live: published.version,
            })
          : t("failedFirst", { n: version, reason: reasons(`reasons.${error instanceof PublishFailed ? (error.result.error ?? "build") : error.reason}`) })
        : error && !(error instanceof AddressProblem)
          ? errorText(error)
          : "";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <form onSubmit={submit} noValidate className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle className="pr-6">{t("title", { name })}</DialogTitle>
            <DialogDescription>
              {!published
                ? t("firstDescription", { n: version })
                : published.version < version
                  ? t("changesDescription", { n: version, live: published.version, address: host(published.siteUrl) })
                  : t("liveDescription")}
            </DialogDescription>
          </DialogHeader>

          {!published ? (
            <div className="flex flex-col gap-1.5">
              <label htmlFor={`${id}-address`} className="text-sm font-medium text-gray-900">
                {t("address")}
              </label>
              <div className="flex items-center gap-1.5">
                <Input
                  id={`${id}-address`}
                  value={address}
                  onChange={(event) => {
                    setAddress(event.target.value.trim().toLowerCase());
                    if (problem) setProblem("");
                  }}
                  disabled={publishing}
                  autoComplete="off"
                  spellCheck={false}
                  aria-invalid={field ? true : undefined}
                  aria-describedby={field ? `${id}-problem` : undefined}
                />
                <span className="shrink-0 text-sm text-gray-500">.{zone}</span>
              </div>
              {field ? (
                <p id={`${id}-problem`} role="alert" className="text-sm text-destructive">
                  {field}
                </p>
              ) : null}
            </div>
          ) : null}

          {publishing ? (
            <output className="block text-sm text-gray-700">{t("publishing", { n: version })}</output>
          ) : done && published ? (
            <output className="block text-sm text-gray-700">
              {t("liveNow", { n: version })}{" "}
              <a href={published.siteUrl} target="_blank" rel="noreferrer" className="text-[#0058cc] hover:underline">
                {host(published.siteUrl)}
              </a>{" "}
              <span className="text-gray-500">{t("public")}</span>
            </output>
          ) : failed ? (
            <div role="alert" className="flex flex-col gap-2 text-sm text-gray-700">
              <p>{failed}</p>
              {error instanceof PublishFailed && error.result.logTail ? (
                <details>
                  <summary className="cursor-pointer text-xs text-gray-500">{reasons("lines")}</summary>
                  <pre className="mt-2 max-h-48 overflow-auto rounded-md bg-gray-50 p-2 text-xs whitespace-pre-wrap">{error.result.logTail}</pre>
                </details>
              ) : null}
            </div>
          ) : null}

          <DialogFooter>
            {done ? (
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                {t("close")}
              </Button>
            ) : (
              <>
                <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                  {publishing ? t("close") : t("cancel")}
                </Button>
                <Button type="submit" disabled={publishing}>
                  {failed ? t("retry") : published ? t("publishChanges") : t("publish")}
                </Button>
              </>
            )}
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
