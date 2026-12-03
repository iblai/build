"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { hasNonExpiredAuthToken } from "@iblai/iblai-js/web-utils/auth";
import { DescriptionBox } from "@/components/landing/description-box";
import { buttonVariants } from "@/components/ui/button";
import { redirectToAuthSpa } from "@/lib/iblai/auth-utils";
import { hasDraft, saveDraft } from "@/lib/base/draft";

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
  useEffect(() => {
    const signed = hasNonExpiredAuthToken();
    setSignedIn(signed);
    // Back from the free plan's checkout, signed in, with the description still kept.
    if (signed && hasDraft()) router.replace(START);
  }, [router]);

  const start = (description: string) => {
    saveDraft(description);
    if (hasNonExpiredAuthToken()) router.push(START);
    else void redirectToAuthSpa(START);
  };

  return (
    <div className="flex min-h-dvh flex-col bg-[var(--sidebar-bg,#fafbfc)]">
      <header className="flex items-center justify-between px-4 py-3 md:px-6">
        <Image src="/images/iblai-logo.png" alt="ibl.ai" width={88} height={28} priority className="h-7 w-auto" />
        {signedIn ? (
          <Link href="/start" className={buttonVariants({ variant: "outline", size: "sm" })}>
            {t("signedIn")}
          </Link>
        ) : (
          <button type="button" className={buttonVariants({ variant: "outline", size: "sm" })} onClick={() => void redirectToAuthSpa("/start")}>
            {t("signIn")}
          </button>
        )}
      </header>
      <main id="main-content" className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center gap-6 px-4 pb-16">
        <div className="flex flex-col gap-2">
          <h1 className="text-2xl font-semibold text-gray-900 md:text-3xl">{t("title")}</h1>
          <p className="text-base text-gray-600">{t("lead")}</p>
        </div>
        <DescriptionBox onStart={start} />
      </main>
    </div>
  );
}
