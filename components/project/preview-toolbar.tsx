"use client";

import { useEffect, useId, useState } from "react";
import { useTranslations } from "next-intl";
import { ExternalLink, RotateCw } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export const WIDTHS = { desktop: null, tablet: 768, phone: 390 } as const;
export type Width = keyof typeof WIDTHS;

/** A typed path as the frame opens it: one leading slash, nothing before it. */
export const normalPath = (typed: string) => `/${typed.trim().replace(/^\/+/, "")}`;

/**
 * How the builder checks a version (PREV-01 to PREV-04): its width, one of its pages or a typed
 * path, a refresh, and the version on its own in a new tab at the preview address.
 */
export function PreviewToolbar({
  width,
  onWidth,
  path,
  onPath,
  pages,
  onRefresh,
  href,
}: {
  width: Width;
  onWidth: (width: Width) => void;
  path: string;
  onPath: (path: string) => void;
  /** The version's pages, once read from its archive. */
  pages: string[] | null;
  onRefresh: () => void;
  /** The current page at the preview address. */
  href: string;
}) {
  const t = useTranslations("Preview");
  const id = useId();
  const [typed, setTyped] = useState(path);
  useEffect(() => setTyped(path), [path]);
  const listed = pages ?? ["/"];

  return (
    <div className="flex shrink-0 flex-wrap items-center gap-2 pb-2 text-sm">
      <fieldset className="flex items-center rounded-lg border border-[var(--border-color,#e5e7eb)] bg-white p-0.5">
        <legend className="sr-only">{t("width")}</legend>
        {(Object.keys(WIDTHS) as Width[]).map((name) => (
          <button
            key={name}
            type="button"
            aria-pressed={width === name}
            onClick={() => onWidth(name)}
            className={cn("min-h-8 rounded-md px-2.5 text-xs", width === name ? "bg-gray-100 font-medium text-gray-900" : "text-gray-600 hover:text-gray-900")}
          >
            {t(`widths.${name}`)}
          </button>
        ))}
      </fieldset>
      <label htmlFor={`${id}-page`} className="sr-only">
        {t("page")}
      </label>
      <select
        id={`${id}-page`}
        value={listed.includes(path) ? path : ""}
        onChange={(event) => event.target.value && onPath(event.target.value)}
        className="h-8 max-w-40 rounded-lg border border-[var(--border-color,#e5e7eb)] bg-white px-2 text-xs text-gray-700"
      >
        {listed.includes(path) ? null : <option value="">{path}</option>}
        {listed.map((page) => (
          <option key={page} value={page}>
            {page}
          </option>
        ))}
      </select>
      <form
        className="flex min-w-32 flex-1 items-center"
        onSubmit={(event) => {
          event.preventDefault();
          onPath(normalPath(typed));
        }}
      >
        <label htmlFor={`${id}-path`} className="sr-only">
          {t("path")}
        </label>
        <Input id={`${id}-path`} value={typed} onChange={(event) => setTyped(event.target.value)} spellCheck={false} autoComplete="off" className="h-8 text-xs" />
      </form>
      <Button variant="ghost" size="icon-sm" aria-label={t("refresh")} onClick={onRefresh}>
        <RotateCw aria-hidden />
      </Button>
      <a href={href} target="_blank" rel="noreferrer" aria-label={t("newTab")} className={buttonVariants({ variant: "ghost", size: "icon-sm" })}>
        <ExternalLink aria-hidden />
      </a>
    </div>
  );
}
