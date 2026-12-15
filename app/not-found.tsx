import type { Metadata } from "next";
import { Glow } from "@/components/glow";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = { title: "Page not found" };

/** An address Base doesn't have, on Base's own page with a way back (PROJ-13). */
export default async function NotFound() {
  const t = await getTranslations("NotFound");
  return (
    <main
      id="main-content"
      className="relative isolate flex min-h-dvh flex-col items-center justify-center gap-3 bg-[var(--sidebar-bg,#fafbfc)] px-4 text-center"
    >
      <Glow />
      <h1 className="base-rise text-2xl font-semibold tracking-tight text-gray-900 md:text-3xl">{t("title")}</h1>
      <p className="max-w-sm text-sm text-gray-600">{t("description")}</p>
      <Link href="/start" className={buttonVariants({ className: "base-button h-9 px-4" })}>
        {t("back")}
      </Link>
    </main>
  );
}
