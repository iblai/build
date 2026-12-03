"use client";

import { useTranslations } from "next-intl";
import type { Version } from "@/lib/base/versions";

/** Every version, newest first: what the agent said it built, the files it changed, and its state (FR-004). */
export function VersionList({ versions }: { versions: Version[] }) {
  const t = useTranslations("Versions");
  return (
    <ol className="flex flex-col gap-3 overflow-y-auto px-4 pb-4">
      {[...versions].reverse().map((v) => (
        <li key={v.n} className="rounded-lg border border-[var(--border-color,#e5e7eb)] bg-white p-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-medium text-gray-900">{t("item", { n: v.n })}</h3>
            <span className="text-xs text-gray-500">{t(v.preview.status)}</span>
          </div>
          <time dateTime={v.at} className="text-xs text-gray-500">
            {new Date(v.at).toLocaleString("en")}
          </time>
          {v.summary ? <p className="mt-2 line-clamp-6 text-sm whitespace-pre-line text-gray-700">{v.summary}</p> : null}
          {v.files.length || v.otherFiles ? (
            <p className="mt-2 text-xs break-words text-gray-500">
              {v.files.length ? t("changed", { files: v.files.join(", ") }) : null}
              {v.otherFiles ? ` ${t("otherFiles")}` : null}
            </p>
          ) : null}
        </li>
      ))}
    </ol>
  );
}
