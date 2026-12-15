"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useErrorText } from "@/components/platform/use-error-text";
import { useOrgSettings, type OrgSettings } from "@/lib/iblai/metadata";
import { platformPath, resolveAppTenant } from "@/lib/iblai/tenant";
import { latestOnly, SEARCH_PAUSE_MS, searchProjects } from "@/lib/base/search";
import type { ProjectRow } from "@/lib/base/projects";
import type { PlatformSetup } from "@/lib/base/setup";

/** Search the platform's projects as one types; a failure is named with a retry (FIND-01, FIND-04). */
export function SearchDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const t = useTranslations("Search");
  const errorText = useErrorText();
  const org = resolveAppTenant();
  const { settings, loadError, refetch } = useOrgSettings<OrgSettings & PlatformSetup>();
  const agentId = settings.builderAgentId ?? "";
  const [query, setQuery] = useState("");
  const [rows, setRows] = useState<ProjectRow[] | null>(null);
  const [more, setMore] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [attempt, setAttempt] = useState(0);
  const tickets = useRef(latestOnly());

  useEffect(() => {
    const q = query.trim();
    const ticket = tickets.current.take();
    if (!q) {
      setRows(null);
      setError(null);
      return;
    }
    const timer = setTimeout(() => {
      const run = agentId ? searchProjects(org, agentId, q) : Promise.resolve({ rows: [], more: false });
      run.then(
        (found) => {
          if (!tickets.current.isLatest(ticket)) return;
          setError(null);
          setRows(found.rows);
          setMore(found.more);
        },
        (failure) => {
          if (!tickets.current.isLatest(ticket)) return;
          setRows(null);
          setError(failure);
        },
      );
    }, SEARCH_PAUSE_MS);
    return () => clearTimeout(timer);
  }, [query, org, agentId, attempt]);

  const close = () => onOpenChange(false);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="base-rise sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
        </DialogHeader>
        <Input type="search" aria-label={t("label")} placeholder={t("placeholder")} value={query} onChange={(e) => setQuery(e.target.value)} />
        <div aria-live="polite" className="min-h-10 text-sm">
          {error || loadError ? (
            <div role="alert" className="flex items-center justify-between gap-3">
              <span>
                {t("failed")} {errorText(loadError ?? error)}
              </span>
              <Button variant="outline" size="sm" onClick={() => (loadError ? void refetch() : setAttempt((n) => n + 1))}>
                {t("retry")}
              </Button>
            </div>
          ) : rows === null ? (
            <p className="text-muted-foreground">{t("hint")}</p>
          ) : rows.length === 0 ? (
            <p className="text-muted-foreground">{t("none", { query: query.trim() })}</p>
          ) : (
            <ul aria-label={t("title")} className="-mx-2 flex max-h-80 flex-col overflow-y-auto">
              {rows.map((row) => (
                <li key={row.id}>
                  <Link
                    href={platformPath(`/projects/${row.id}`)}
                    onClick={close}
                    className="flex flex-col rounded-md px-2 py-2 hover:bg-gray-50 focus-visible:bg-gray-50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0058cc] focus-visible:outline-none"
                  >
                    <span className="font-medium text-gray-900">{row.name}</span>
                    {row.description ? <span className="truncate text-xs text-muted-foreground">{row.description}</span> : null}
                  </Link>
                </li>
              ))}
              {more ? <li className="px-2 pt-2 text-xs text-muted-foreground">{t("more", { count: rows.length })}</li> : null}
            </ul>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
