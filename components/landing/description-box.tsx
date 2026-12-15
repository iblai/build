"use client";

import { useId, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Busy, ButtonBusy } from "@/components/busy";
import { DESCRIPTION_MAX } from "@/lib/base/names";

/**
 * Where a project starts: one labelled box, its problem named beside it before anything is sent
 * (BUILD-13), an optional note under it, and the start button.
 */
export function DescriptionBox({
  onStart,
  busy = false,
  status,
  error,
  note,
  initial = "",
}: {
  onStart: (description: string) => void;
  busy?: boolean;
  /** What Base is doing after the start, such as setting itself up (BUILD-05); heard, never shown. */
  status?: string;
  /** A refusal from the platform, already in Base's words. */
  error?: ReactNode;
  note?: ReactNode;
  initial?: string;
}) {
  const t = useTranslations("Projects");
  const id = useId();
  const [value, setValue] = useState(initial);
  const [problem, setProblem] = useState("");

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const description = value.trim();
    const count = Array.from(description).length;
    if (!description) return setProblem(t("empty"));
    if (count > DESCRIPTION_MAX) return setProblem(t("tooLong", { max: DESCRIPTION_MAX.toLocaleString("en"), count: count.toLocaleString("en") }));
    setProblem("");
    onStart(description);
  };

  const message = problem || error;
  return (
    <form onSubmit={submit} className="base-gradient-ring shadow-[0_12px_40px_-16px_rgba(0,88,204,0.35)]" noValidate>
      <div className="rounded-[15px] bg-white p-4">
      <label htmlFor={`${id}-box`} className="text-sm font-medium text-gray-900">
        {t("boxLabel")}
      </label>
      <textarea
        id={`${id}-box`}
        value={value}
        onChange={(event) => {
          setValue(event.target.value);
          if (problem) setProblem("");
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) event.currentTarget.form?.requestSubmit();
        }}
        rows={4}
        placeholder={t("boxPlaceholder")}
        aria-invalid={problem ? true : undefined}
        aria-describedby={message ? `${id}-problem` : undefined}
        disabled={busy}
        className="mt-2 block w-full resize-y rounded-lg border-0 bg-transparent px-0 py-2 text-base text-gray-900 outline-none placeholder:text-gray-400 disabled:text-gray-500"
      />
      {message ? (
        <p id={`${id}-problem`} role="alert" className="mt-2 text-sm text-destructive">
          {message}
        </p>
      ) : null}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        {busy ? <Busy label={status ?? t("starting")} /> : <p className="text-xs text-muted-foreground">{note}</p>}
        <Button type="submit" disabled={busy} className="base-button h-9 px-4">
          <ButtonBusy busy={busy} label={t("start")} />
        </Button>
      </div>
      </div>
    </form>
  );
}
