"use client";

import { ButtonBusy } from "@/components/busy";
import { useId, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useUsername } from "@iblai/iblai-js/web-utils";
import { useGetUserMetadataQuery, useUpdateUserAccountMutation } from "@iblai/iblai-js/data-layer";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useErrorText } from "@/components/platform/use-error-text";
import { useUserSettings } from "@/lib/iblai/metadata";
import { NAME_MAX, nameProblem, ROLES, shouldAsk, SIZES, type CompanySize, type OnboardingAnswers } from "@/lib/base/onboarding";
import type { Role } from "@/lib/base/templates";

const option =
  "rounded-lg border border-gray-200 bg-white px-3 py-2 text-left text-sm text-gray-800 aria-pressed:border-[#0058cc] aria-pressed:bg-[#eef6fc] aria-pressed:text-[#0058cc]";

/** Name, role and company size, once per user, each step skippable (ONB-01 to ONB-06, ONB-09). */
export function OnboardingDialog() {
  // Only a failed read hides the dialog: a failed save is the dialog's own to name (ONB-06).
  const { settings, update, isLoading, loadError } = useUserSettings();
  const username = useUsername() ?? "";
  const account = useGetUserMetadataQuery({ params: { username } }, { skip: !username });
  const answers = settings as OnboardingAnswers;
  const [closed, setClosed] = useState(false);
  if (closed || !shouldAsk(!isLoading && !loadError, answers) || !username || account.isLoading) return null;
  const held = (account.data as { name?: unknown } | undefined)?.name;
  return <Steps initial={answers} accountName={typeof held === "string" ? held.trim() : ""} username={username} save={update} onDone={() => setClosed(true)} />;
}

function Steps({
  initial,
  accountName,
  username,
  save,
  onDone,
}: {
  initial: OnboardingAnswers;
  /** The name the account already holds, which the name step opens on (ONB-09). */
  accountName: string;
  username: string;
  save: (patch: OnboardingAnswers) => Promise<void>;
  onDone: () => void;
}) {
  const t = useTranslations("Onboarding");
  const errorText = useErrorText();
  const id = useId();
  const [updateAccount] = useUpdateUserAccountMutation();
  const [step, setStep] = useState(1);
  const [name, setName] = useState(accountName);
  const [problem, setProblem] = useState<"empty" | "tooLong" | null>(null);
  const [role, setRole] = useState<Role | undefined>(initial.role);
  const [size, setSize] = useState<CompanySize | undefined>(initial.companySize);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<unknown>(null);
  // Try again repeats the save that failed, whichever button asked for it.
  const retry = useRef<() => void>(() => undefined);

  const attempt = async (write: () => Promise<void>) => {
    retry.current = () => void attempt(write);
    setSaving(true);
    setFailure(null);
    try {
      await write();
    } catch (e) {
      setFailure(e);
    } finally {
      setSaving(false);
    }
  };

  const finish = (patch: OnboardingAnswers) =>
    attempt(async () => {
      await save({ ...patch, onboardingDone: true });
      onDone();
    });

  const next = () => {
    setFailure(null);
    if (step === 1) {
      const found = nameProblem(name);
      if (found) return setProblem(found);
      const typed = name.trim();
      return void attempt(async () => {
        // Unchanged, the account already holds it.
        if (typed !== accountName) await updateAccount({ username, name: typed }).unwrap();
        setStep(2);
      });
    }
    if (step === 2) return setStep(3);
    void finish({ role, companySize: size });
  };

  const skip = () => {
    setFailure(null);
    if (step < 3) return setStep(step + 1);
    void finish({ role, companySize: undefined });
  };

  return (
    <Dialog open onOpenChange={() => undefined}>
      <DialogContent className="base-rise sm:max-w-md" showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>{t("step", { n: step })}</DialogDescription>
        </DialogHeader>
        {step === 1 ? (
          <div className="flex flex-col gap-2">
            <label htmlFor={`${id}-name`} className="text-sm font-medium text-gray-900">
              {t("nameLabel")}
            </label>
            <Input
              id={`${id}-name`}
              value={name}
              autoComplete="name"
              aria-invalid={problem ? true : undefined}
              aria-describedby={problem ? `${id}-problem` : undefined}
              onChange={(e) => {
                setName(e.target.value);
                setProblem(null);
              }}
            />
            {problem ? (
              <p id={`${id}-problem`} role="alert" className="text-sm text-destructive">
                {problem === "empty" ? t("nameEmpty") : t("nameTooLong", { max: NAME_MAX })}
              </p>
            ) : null}
          </div>
        ) : step === 2 ? (
          <fieldset className="flex min-w-0 flex-col gap-2">
            <legend className="mb-2 text-sm font-medium text-gray-900">{t("roleLabel")}</legend>
            <div className="grid grid-cols-2 gap-2">
              {ROLES.map((r) => (
                <button key={r} type="button" aria-pressed={role === r} onClick={() => setRole(r)} className={option}>
                  {t(`roles.${r}`)}
                </button>
              ))}
            </div>
          </fieldset>
        ) : (
          <fieldset className="flex min-w-0 flex-col gap-2">
            <legend className="mb-2 text-sm font-medium text-gray-900">{t("sizeLabel")}</legend>
            <div className="grid grid-cols-2 gap-2">
              {SIZES.map((s) => (
                <button key={s} type="button" aria-pressed={size === s} onClick={() => setSize(s)} className={option}>
                  {t(`sizes.${s}`)}
                </button>
              ))}
            </div>
          </fieldset>
        )}
        {failure ? (
          <div role="alert" className="flex items-center justify-between gap-3 text-sm">
            <span>
              {t("failed")} {errorText(failure)}
            </span>
            <Button variant="outline" size="sm" onClick={() => retry.current()}>
              {t("retry")}
            </Button>
          </div>
        ) : null}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Button variant="ghost" size="sm" disabled={saving} onClick={() => void finish({ role, companySize: size })}>
            {t("skipAll")}
          </Button>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={saving} onClick={skip}>
              {t("skip")}
            </Button>
            <Button size="sm" disabled={saving} onClick={next}>
              <ButtonBusy busy={saving} label={step === 3 ? t("finish") : t("next")} busyLabel={t("saving")} />
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
