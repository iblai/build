"use client";

import { useEffect, useState } from "react";
import { followBeforePage, followTarget } from "./platform-switch";

/** Platform pages that are up and follow by themselves. */
let pagesUp = 0;

/**
 * Another tab finished signing in to another platform: follow it home,
 * unless this tab holds work — then hold, and follow once `busy` clears.
 * iblai/base#323's hook, with its rule in `followTarget`.
 */
export function useFollowPlatformSwitch(
  routeOrg: string,
  busy: boolean,
  home: (org: string) => string,
) {
  const [switchedTo, setSwitchedTo] = useState<string | null>(null);
  useEffect(() => {
    if (!routeOrg) return;
    pagesUp += 1;
    const onStorage = (event: StorageEvent) => {
      const org = followTarget(event.key, event.newValue, localStorage.getItem("tenant"), routeOrg);
      if (org) setSwitchedTo(org);
    };
    window.addEventListener("storage", onStorage);
    return () => {
      pagesUp -= 1;
      window.removeEventListener("storage", onStorage);
    };
  }, [routeOrg]);
  useEffect(() => {
    if (switchedTo && !busy) window.location.assign(home(switchedTo));
  }, [switchedTo, busy, home]);
  // Non-null while held: the page says "You switched to {platform} in another tab." with Go.
  return switchedTo;
}

/** The same follow while no page is up yet (a loading screen, a refused platform): the tab goes at once (SWITCH-14). */
export function useFollowPlatformSwitchBeforePage(routeOrg: string, home: (org: string) => string) {
  useEffect(() => {
    if (!routeOrg) return;
    const onStorage = (event: StorageEvent) => {
      const org = followBeforePage(pagesUp > 0, event.key, event.newValue, localStorage.getItem("tenant"), routeOrg);
      if (org) window.location.assign(home(org));
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [routeOrg, home]);
}
