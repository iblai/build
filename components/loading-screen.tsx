"use client";

import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * The one loading / busy screen, the OS's look: white, a centred Lucide arc in
 * brand blue. The arc is rendered directly (not the SDK `Spinner`, which
 * hardcodes `text-blue-500`) so the colour and size match the OS `Spinner`
 * exactly — `Loader2` at `h-8` in `#2563EB`. Full page by default; `overlay`
 * covers the viewport (opaque, above everything, like the OS boot loader) while
 * something saves or redirects and the user must not interact. Busy forms keep
 * their controls disabled underneath it as well.
 */
export function LoadingScreen({
  message,
  overlay = false,
  className,
}: {
  message?: string;
  /** Cover the viewport and block interaction while something saves or redirects. */
  overlay?: boolean;
  className?: string;
}) {
  return (
    <output
      aria-live="polite"
      aria-label={message ?? "Loading"}
      className={cn(
        "flex flex-col items-center justify-center gap-4",
        overlay ? "fixed inset-0 z-[9999] bg-white" : "min-h-screen w-full",
        className,
      )}
    >
      <Loader2 aria-hidden className="h-8 w-8 motion-safe:animate-spin text-[#2563EB]" />
      {/* Waits show motion, never words (spec 003 LOOK-01). */}
      {message && <p className="sr-only">{message}</p>}
    </output>
  );
}
