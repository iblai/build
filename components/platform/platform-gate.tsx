"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { useUserPlatformsQuery } from "@iblai/iblai-js/data-layer";
import { Glow } from "@/components/glow";
import { LoadingScreen } from "@/components/loading-screen";
import { PlatformRefused } from "@/components/platform/platform-refused";
import { useErrorText } from "@/components/platform/use-error-text";
import { Button } from "@/components/ui/button";
import config from "@/lib/iblai/config";
import { tokenRefreshUrl } from "@/lib/iblai/auth-utils";
import { signInIfSessionEnded } from "@/lib/iblai/session-check";
import { membershipView, platformRefusal, platformsRead, readTenants } from "@/lib/iblai/tenant";
import { useDocumentTitle } from "@/lib/use-document-title";

/** What the SDK's provider calls when it gives up on the platform: named here, never a sign-out (FR-021). */
export type GiveUp = (() => void) | undefined;

type Props = { platform: string; username: string; children: (giveUp: GiveUp) => ReactNode };

/**
 * The platform in the address opens only once the builder's platforms, read fresh, hold it
 * (FR-021, SESSION-04); off a platform route, or without a username, the stored list decides.
 */
export function PlatformGate({ platform, username, children }: Props) {
  if (!platform || !username) {
    const refusal = platformRefusal(platform, readTenants());
    return refusal ? <PlatformRefused reason={refusal} /> : children(undefined);
  }
  return <Membership platform={platform} username={username}>{children}</Membership>;
}

function Membership({ platform, username, children }: Props) {
  const memberships = useUserPlatformsQuery({ username });
  const [gaveUp, setGaveUp] = useState(false);
  // A refused read may be a dead session: the check signs in again, or says it holds (FR-020).
  const refusal = (memberships.error as { status?: unknown } | undefined)?.status === 403 ? memberships.error : null;
  const [heldAfter, setHeldAfter] = useState<unknown>(null);
  useEffect(() => {
    if (!refusal) return;
    let current = true;
    void signInIfSessionEnded(config.dmUrl(), () => {
      window.location.href = tokenRefreshUrl();
    }).then((ended) => {
      if (current && !ended) setHeldAfter(refusal);
    });
    return () => {
      current = false;
    };
  }, [refusal]);

  const view = membershipView(platform, platformsRead(memberships, refusal !== null && heldAfter === refusal, gaveUp));
  if (view.show === "loading") return <LoadingScreen />;
  if (view.show === "refused") return <PlatformRefused reason={view.reason} />;
  if (view.show === "failed") {
    return (
      <PlatformsFailed
        error={memberships.error}
        onRetry={() => {
          setGaveUp(false);
          void memberships.refetch();
        }}
      />
    );
  }
  return children(() => setGaveUp(true));
}

/** The builder's platforms that didn't load, in Base's words, with a retry (SESSION-04). */
function PlatformsFailed({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const t = useTranslations("PlatformGate");
  const errorText = useErrorText();
  useDocumentTitle(`${t("title")} · Base`);
  return (
    <main
      id="main-content"
      className="relative isolate flex min-h-dvh flex-col items-center justify-center gap-3 bg-[var(--sidebar-bg,#fafbfc)] px-4 text-center"
    >
      <Glow />
      <h1 className="base-rise text-2xl font-semibold tracking-tight text-gray-900 md:text-3xl">{t("title")}</h1>
      <div
        role="alert"
        className="flex w-full max-w-md items-center justify-between gap-3 rounded-lg border border-gray-200 bg-white px-4 py-3 text-left text-sm"
      >
        <span>
          {t("failed")} {errorText(error)}
        </span>
        <Button variant="outline" size="sm" onClick={onRetry}>
          {t("retry")}
        </Button>
      </div>
    </main>
  );
}
