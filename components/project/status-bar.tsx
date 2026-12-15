"use client";

import { Busy } from "@/components/busy";
import { useTranslations } from "next-intl";
import { useOpenPlanPicker } from "@/components/credit-exhaustion-handler";
import { Button } from "@/components/ui/button";
import { clock, type Outcome } from "@/lib/base/request";

/** What the status bar says after a request, or about the page. */
export type Notice = { kind: Outcome | "noArchive" | "noSkills" | "machineDown" | "otherTab" | "error"; text?: string };

/**
 * One quiet line over the chat: the first request waiting, the agent's time and the platform's
 * balance while it works (BUILD-04), stopping (BUILD-10), and how the last request ended.
 */
export function StatusBar({
  first,
  working,
  spent,
  balance,
  stopping,
  canStop,
  notice,
  switchedTo,
  onStop,
  onContinue,
  onRetry,
}: {
  first: boolean;
  working: boolean;
  spent: number;
  balance: string | null;
  stopping: boolean;
  canStop: boolean;
  notice: Notice | null;
  /** Another tab switched platforms while this one holds work (FR-014); Go follows it. */
  switchedTo: { name: string; go: () => void } | null;
  onStop: () => void;
  onContinue: () => void;
  onRetry: () => void;
}) {
  const t = useTranslations("Project");
  const projects = useTranslations("Projects");
  const openPlanPicker = useOpenPlanPicker();

  let body: React.ReactNode = null;
  if (working) {
    body = (
      <>
        <span className="tabular-nums">{t("working", { time: clock(spent) })}</span>
        {balance ? <span className="text-gray-500">{t("balance", { credits: Number(balance).toLocaleString("en") })}</span> : null}
        <span className="ml-auto">
          {stopping ? (
            <Busy label={t("stopping")} />
          ) : (
            <Button variant="outline" size="sm" onClick={onStop} disabled={!canStop}>
              {t("stop")}
            </Button>
          )}
        </span>
      </>
    );
  } else if (notice) {
    const action =
      notice.kind === "stopped-at-limit" ? (
        <Button variant="outline" size="sm" onClick={onContinue}>
          {t("continue")}
        </Button>
      ) : notice.kind === "failed" || notice.kind === "noArchive" || notice.kind === "noSkills" || notice.kind === "machineDown" ? (
        <Button variant="outline" size="sm" onClick={onRetry}>
          {t("retry")}
        </Button>
      ) : notice.kind === "refused-for-credits" ? (
        <Button variant="outline" size="sm" onClick={openPlanPicker}>
          {t("addCredits")}
        </Button>
      ) : null;
    const text =
      notice.kind === "stopped-at-limit"
        ? t("limit")
        : notice.kind === "stopped"
          ? t("stopped")
          : notice.kind === "failed"
            ? t("failed", { reason: notice.text ?? "" }).trim()
            : notice.kind === "refused-for-credits"
              ? t("refused")
              : notice.kind === "noArchive"
                ? t("noArchive")
                : notice.kind === "noSkills"
                  ? t("noSkills")
                  : notice.kind === "machineDown"
                    ? t("machineDown")
                    : notice.kind === "otherTab"
                      ? t("otherTab")
                      : (notice.text ?? "");
    if (text) {
      body = (
        <>
          <span role={["error", "failed", "noSkills", "machineDown"].includes(notice.kind) ? "alert" : undefined}>{text}</span>
          {action ? <span className="ml-auto">{action}</span> : null}
        </>
      );
    }
  } else if (first) {
    body = (
      <span>
        {t("ready")} {projects("credits")}
      </span>
    );
  }
  const held = switchedTo ? (
    <div className="flex w-full items-center gap-3">
      <span>{t("switchedElsewhere", { platform: switchedTo.name })}</span>
      <span className="ml-auto">
        <Button variant="outline" size="sm" onClick={switchedTo.go}>
          {t("goThere")}
        </Button>
      </span>
    </div>
  ) : null;
  if (!body && !held) return null;
  return (
    <div className="flex min-h-11 shrink-0 flex-wrap items-center gap-x-3 gap-y-1 border-b border-[var(--border-color,#e5e7eb)] bg-white px-4 py-2 text-sm text-gray-700 md:pl-8" aria-live="polite">
      {held}
      {body}
    </div>
  );
}
