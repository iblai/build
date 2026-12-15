"use client";

import { Glow } from "@/components/glow";
import { useTranslations } from "next-intl";
import { buttonVariants } from "@/components/ui/button";
import { useDocumentTitle } from "@/lib/use-document-title";

/** A platform address Base won't open, `main` or one the user isn't on, with the way to theirs (PROJ-10, PROJ-11). */
export function PlatformRefused({ reason }: { reason: "main" | "notYours" }) {
  const t = useTranslations("PlatformRefused");
  useDocumentTitle(`${t(`${reason}.title`)} · Base`);
  return (
    <main
      id="main-content"
      className="relative isolate flex min-h-dvh flex-col items-center justify-center gap-3 bg-[var(--sidebar-bg,#fafbfc)] px-4 text-center"
    >
      <Glow />
      <h1 className="base-rise text-2xl font-semibold tracking-tight text-gray-900 md:text-3xl">{t(`${reason}.title`)}</h1>
      <p className="max-w-sm text-sm text-gray-600">{t(`${reason}.description`)}</p>
      {/* A full load: a client step from here turns the SDK's platform switch on mid-session. */}
      {/* oxlint-disable-next-line next/no-html-link-for-pages */}
      <a href="/start" className={buttonVariants({ className: "base-button h-9 px-4" })}>
        {t("choose")}
      </a>
    </main>
  );
}
