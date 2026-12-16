"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useUserPlatformsQuery } from "@iblai/iblai-js/data-layer";
import { DescriptionBox } from "@/components/landing/description-box";
import { LoadingScreen } from "@/components/loading-screen";
import { Glow } from "@/components/glow";
import { PlatformsFailed, useSessionHolds } from "@/components/platform/platform-gate";
import { buttonVariants } from "@/components/ui/button";
import config from "@/lib/iblai/config";
import { loginReturnUrl } from "@/lib/iblai/auth-utils";
import { storedUsername } from "@/lib/iblai/session-check";
import { platformsRead, readTenants, type TenantEntry } from "@/lib/iblai/tenant";
import { saveDraft, takeDraft } from "@/lib/base/draft";
import { freePlanUrl, startRoute, type StartRoute } from "@/lib/base/start";

/**
 * Where sign-in from base.iblai.me lands (START-02 to START-04): the description typed before it
 * goes to a new project on the visitor's platform, after a choice when they have several, and the
 * free plan is offered when they have none. Nothing is built on `main`.
 */
export default function StartPage() {
  return (
    <Suspense fallback={<LoadingScreen />}>
      <Start />
    </Suspense>
  );
}

function Start() {
  const t = useTranslations("Start");
  const router = useRouter();
  const expected = useSearchParams().get("draft") === "1";
  const draft = useRef<string | null>(null);
  const [route, setRoute] = useState<StartRoute | null>(null);
  // Read on arrival, never the stored list: a sign-in empties it, and from base.iblai.me the SDK doesn't refill it (START-06).
  const [username] = useState(storedUsername);
  const [openedAt] = useState(Date.now);
  const list = useUserPlatformsQuery({ username }, { skip: !username, refetchOnMountOrArgChange: true });
  const read = platformsRead(list, useSessionHolds(list.error), false);
  const fresh = read.status === "answered" && (list.fulfilledTimeStamp ?? 0) >= openedAt;
  const tenants: TenantEntry[] | null = !username
    ? readTenants()
    : fresh
      ? (list.data ?? []).map(({ key, is_admin, platform_name }) => ({ key, is_admin, platform_name }))
      : null;
  const decided = useRef<TenantEntry[]>([]);

  // Read once: the description starts one project at most.
  useEffect(() => {
    draft.current = takeDraft();
  }, []);
  useEffect(() => {
    if (route || !tenants) return;
    decided.current = tenants;
    setRoute(startRoute(tenants, draft.current, expected));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route, tenants]);

  /** On to the platform's projects page, which starts the project when a description came along. */
  const go = (key: string) => {
    if (draft.current) saveDraft(draft.current);
    router.replace(`/platform/${encodeURIComponent(key)}${draft.current ? "?start=1" : ""}`);
  };
  useEffect(() => {
    if (route?.kind === "go") go(route.key);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route]);

  // A list that didn't load is named, never taken for no platform (START-07).
  if (!route && (read.status === "failed" || (read.status === "refused" && read.sessionHolds))) {
    return <PlatformsFailed title={t("title")} error={list.error} onRetry={() => void list.refetch()} />;
  }
  if (!route || route.kind === "go") return <LoadingScreen />;
  return (
    <div className="relative isolate flex min-h-dvh flex-col bg-[var(--sidebar-bg,#fafbfc)]">
      <Glow />
      <main id="main-content" className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center gap-6 px-4 py-10">
        {route.kind === "lost" ? (
          <>
            <div className="flex flex-col gap-2">
              <h1 className="text-xl font-semibold text-gray-900">{t("lostTitle")}</h1>
              <p className="text-sm text-gray-600">{t("lost")}</p>
            </div>
            <DescriptionBox
              onStart={(text) => {
                draft.current = text;
                setRoute(startRoute(decided.current, text, false));
              }}
            />
          </>
        ) : route.kind === "choose" ? (
          <>
            <div className="flex flex-col gap-2">
              <h1 className="text-xl font-semibold text-gray-900">{t("choose")}</h1>
              <p className="text-sm text-gray-600">{t("chooseHint")}</p>
            </div>
            <ul className="divide-y divide-gray-100 overflow-hidden rounded-xl border border-[var(--border-color,#e5e7eb)] bg-white">
              {route.platforms.map((platform) => (
                <li key={platform.key}>
                  <button
                    type="button"
                    onClick={() => go(platform.key)}
                    className="flex w-full flex-col gap-0.5 px-4 py-3 text-left hover:bg-gray-50 focus-visible:bg-gray-50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0058cc] focus-visible:outline-none"
                  >
                    <span className="text-sm font-medium text-gray-900">{platform.platform_name || platform.key}</span>
                    <span className="text-xs text-muted-foreground">{platform.key}</span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <>
            <div className="flex flex-col gap-2">
              <h1 className="text-xl font-semibold text-gray-900">{t("noPlatformTitle")}</h1>
              <p className="text-sm text-gray-600">{t("noPlatform")}</p>
            </div>
            <div className="flex flex-col items-start gap-2">
              <a
                href={freePlanUrl(config.dmUrl(), loginReturnUrl())}
                onClick={() => draft.current && saveDraft(draft.current)}
                className={buttonVariants()}
              >
                {t("createPlatform")}
              </a>
              <p className="text-sm text-gray-600">{t("sameEmail")}</p>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
