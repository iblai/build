"use client";

import { Glow } from "@/components/glow";
import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { hasNonExpiredAuthToken } from "@iblai/iblai-js/web-utils/auth";
import { DescriptionBox } from "@/components/landing/description-box";
import { buttonVariants } from "@/components/ui/button";
import { redirectToAuthSpa } from "@/lib/iblai/auth-utils";
import { hasDraft, keptDraft, saveDraft } from "@/lib/base/draft";

/** Where `/start` knows a description was typed before sign-in, to say so if it did not come back. */
const START = "/start?draft=1";

/**
 * base.iblai.me, public (START-01): what Base does and the box to describe an app. Start keeps the
 * description in this tab and signs in, coming back at `/start` (START-02).
 */
export function Landing() {
  const t = useTranslations("Landing");
  const router = useRouter();
  const [signedIn, setSignedIn] = useState(false);
  // A description started but not signed in with comes back into the box (START-05).
  const [kept, setKept] = useState("");
  useEffect(() => {
    const signed = hasNonExpiredAuthToken();
    setSignedIn(signed);
    setKept(keptDraft());
    // Back from the free plan's checkout, signed in, with the description still kept.
    if (signed && hasDraft()) router.replace(START);
  }, [router]);

  const start = (description: string) => {
    saveDraft(description);
    if (hasNonExpiredAuthToken()) router.push(START);
    else void redirectToAuthSpa(START);
  };

  return (
    <div className="relative isolate flex min-h-dvh flex-col bg-[var(--sidebar-bg,#fafbfc)]">
      <Glow />
      <header className="flex items-center justify-between px-4 py-3 md:px-6">
        <Image src="/images/iblai-logo.png" alt="ibl.ai" width={66} height={28} priority className="h-7 w-auto" />
        {signedIn ? (
          <Link href="/start" className={buttonVariants({ variant: "outline", size: "sm", className: "!border-[#0058cc]/40 bg-white text-[#0058cc] hover:!border-[#0058cc] hover:bg-[#eef6fc] hover:text-[#0058cc]" })}>
            {t("signedIn")}
          </Link>
        ) : (
          <button type="button" className={buttonVariants({ variant: "outline", size: "sm", className: "!border-[#0058cc]/40 bg-white text-[#0058cc] hover:!border-[#0058cc] hover:bg-[#eef6fc] hover:text-[#0058cc]" })} onClick={() => void redirectToAuthSpa("/start")}>
            {t("signIn")}
          </button>
        )}
      </header>
      <main id="main-content" className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center gap-8 px-4 pb-16">
        <div className="base-rise flex flex-col gap-3 text-center">
          <h1 className="text-3xl font-semibold tracking-tight text-balance text-gray-900 md:text-5xl">{t("title")}</h1>
          <p className="text-base text-pretty text-gray-600 md:text-lg">{t("lead")}</p>
        </div>
        <DescriptionBox key={kept} initial={kept} onStart={start} />
      </main>
    </div>
  );
}
