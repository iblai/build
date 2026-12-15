"use client";

import { ButtonBusy } from "@/components/busy";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useErrorText } from "@/components/platform/use-error-text";

/** One confirmation before an app goes down, asked the same way wherever taking down is offered (FR-018). */
export function TakeDownDialog({
  open,
  onOpenChange,
  name,
  address,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  name: string;
  /** The published address, without its scheme. */
  address: string;
  onConfirm: () => Promise<void>;
}) {
  const t = useTranslations("Publish");
  const errorText = useErrorText();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const confirm = async () => {
    setBusy(true);
    setError(null);
    try {
      await onConfirm();
      onOpenChange(false);
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (busy) return;
        if (!next) setError(null);
        onOpenChange(next);
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="pr-6">{t("takeDownTitle", { name })}</DialogTitle>
          <DialogDescription>{t("takeDownDescription", { address })}</DialogDescription>
        </DialogHeader>
        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {errorText(error)}
          </p>
        ) : null}
        <DialogFooter>
          <Button type="button" variant="outline" disabled={busy} onClick={() => onOpenChange(false)}>
            {t("cancel")}
          </Button>
          <Button type="button" variant="destructive" disabled={busy} onClick={() => void confirm()}>
            <ButtonBusy busy={busy} label={error ? t("retry") : t("takeDown")} busyLabel={t("takingDown")} />
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
