"use client";

import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * A wait, shown as motion only (spec 003 LOOK-01 to LOOK-05): the OS spinner, with `label` heard by
 * screen readers and never shown. Still for users who ask for reduced motion.
 */
export function Busy({ label, className, size = "sm" }: { label: string; className?: string; size?: "sm" | "md" }) {
  return (
    <output aria-live="polite" className={cn("inline-flex items-center", className)}>
      <Loader2 aria-hidden className={cn("motion-safe:animate-spin text-[#2563EB]", size === "sm" ? "size-4" : "size-6")} />
      <span className="sr-only">{label}</span>
    </output>
  );
}

/** A button's own label with a spinner beside it while its action waits (LOOK-02); `busyLabel` is heard. */
export function ButtonBusy({ busy, label, busyLabel }: { busy: boolean; label: string; busyLabel?: string }) {
  if (!busy) return <>{label}</>;
  return (
    <>
      <Loader2 aria-hidden className="motion-safe:animate-spin" />
      {label}
      {busyLabel ? (
        <span className="sr-only" aria-live="polite">
          {busyLabel}
        </span>
      ) : null}
    </>
  );
}
