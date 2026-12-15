"use client";

import { createContext, useContext, useEffect } from "react";

/** The platform another tab switched to, named as this tab's list knew it. */
export type HeldFor = { key: string; name: string };

type Hold = { heldFor: HeldFor | null; setBusy: (busy: boolean) => void };

const HoldContext = createContext<Hold | null>(null);

/** The platform layout's follower, handed to its pages. */
export const PlatformSwitchHold = HoldContext.Provider;

/** Keeps this tab on its platform while `busy` (FR-014); returns the platform another tab switched to, while held. */
export function usePlatformSwitchHold(busy: boolean): HeldFor | null {
  const hold = useContext(HoldContext);
  if (!hold) throw new Error("usePlatformSwitchHold needs the platform layout.");
  const { heldFor, setBusy } = hold;
  useEffect(() => {
    setBusy(busy);
    return () => setBusy(false);
  }, [busy, setBusy]);
  return heldFor;
}
