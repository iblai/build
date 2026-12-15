"use client";

import { useCallback, useEffect, useRef } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  getUserEmail,
  setOpenAppleRestrictionModal,
  setOpenContactAdminModal,
  setOpenPricingModal,
  use402ErrorCheck,
  useIsAdmin,
  useSubscriptionConfig,
  type CreditExhaustion,
} from "@iblai/iblai-js/web-utils";
import { useGetAccountBillingInfoQuery } from "@iblai/iblai-js/data-layer";
import {
  AppleRestrictionModal,
  ContactAdminModal,
  UpgradePackageModal,
} from "@iblai/iblai-js/web-containers";
import { useAdminMode } from "@/lib/iblai/admin-mode";
import { loginReturnUrl } from "@/lib/iblai/auth-utils";
import { CREDIT_EXHAUSTION_EVENT } from "@/lib/iblai/credits";
import { resolveAppTenant } from "@/lib/iblai/tenant";
import type { IblaiRootState } from "@/store/iblai-store";

// In lib/iblai/credits.ts so `dmFetch` can dispatch too; exported here as the starter does.
export { CREDIT_EXHAUSTION_EVENT, reportCreditsExhausted } from "@/lib/iblai/credits";

/**
 * One REST 402 reaches the data layer's handler twice (before its throw and
 * again in its catch), so two events this close together are one refusal.
 */
const REPEAT_WINDOW_MS = 1_000;

/**
 * What the app shows when credits run out. The SDK decides the next step in
 * `use402ErrorCheck` and only flips flags on the `subscription` /
 * `appleRestriction` store slices; this component is where those flags become
 * screens, at page size, for everything on this page:
 *
 * - `<Chat>` (the in-process chat) — its `on402Error` calls
 *   `reportCreditsExhausted`.
 * - The free-trial gate (`useShowFreeTrialDialog().executeWithTrialCheck`)
 *   and the navbar's credit balance.
 * - The app's own REST calls: the providers dispatch a credits 402 as the
 *   same `creditsexhausted` event.
 * - An embedded OS agent (`<agent-ai handlecreditexhaustion>`): instead of a
 *   modal inside the chat widget, the element re-dispatches the agent's frame
 *   as a `creditsexhausted` DOM event, fed here to the same `handle402Error`.
 *
 * Who sees what: an admin gets the plan picker in change mode (with billing
 * off, Billing, through `onAddCredits` when given); a free-trial user (signed up on the
 * platform's main organization, the SDK's `mainTenantKey`, and in no other)
 * or anyone whose 402 carries a `pricing_table` gets the plan picker
 * (`UpgradePackageModal`); everyone else the contact-your-admin notice. A
 * desktop/iOS build that may not sell in-app gets the Apple-restriction
 * modal. Mounted once in `app/platform/[tenantKey]/layout.tsx`.
 */
export function CreditExhaustionHandler({
  onAddCredits,
  planPicker = true,
}: {
  /** An admin's way to the app's Billing: "Add One-Time Credits", billing off, or a plan that can't be read. */
  onAddCredits?: () => void;
  /** False when the app renders its own picker on the same flag (the house `UpgradeModal`). */
  planPicker?: boolean;
} = {}) {
  const dispatch = useDispatch();
  const isAdmin = useIsAdmin();
  // The platform's main organization (`main` unless the provider says
  // otherwise): where free-trial users live and the only one that lists and
  // changes plans. Never this app's organization.
  const {
    mainTenantKey: platformMainOrg,
    stripeEnabled,
    openBillingTab,
  } = useSubscriptionConfig();
  // An admin's 402 opens the plan picker; with billing off, Billing in Admin mode.
  const openAdminPicker = useCallback(
    () => dispatch(setOpenPricingModal(true)),
    [dispatch],
  );
  const openBilling = onAddCredits ?? openBillingTab;
  const { handle402Error } = use402ErrorCheck({
    navigateToAdminBilling: stripeEnabled ? openAdminPicker : openBilling,
  });
  const lastHandledAt = useRef(0);
  const openPricingModal = useSelector(
    (state: IblaiRootState) => state.subscription.openPricingModal,
  );
  const openContactAdminModal = useSelector(
    (state: IblaiRootState) => state.subscription.openContactAdminModal,
  );
  const openAppleRestrictionModal = useSelector(
    (state: IblaiRootState) => state.appleRestriction.openAppleRestrictionModal,
  );
  // An admin's picker opens in change mode: their plan marked, the others an
  // upgrade or a downgrade. It waits for the plan, or it would open as Choose
  // Your Plan and then switch. A trial on the main organization has no plan yet.
  const needsPlan = planPicker && isAdmin && openPricingModal;
  const {
    data: billing,
    isSuccess: planLoaded,
    isError: planFailed,
    refetch,
  } = useGetAccountBillingInfoQuery(
    { platform_key: resolveAppTenant() },
    { skip: !needsPlan },
  );
  const currentPlanKey =
    billing && !(billing.free_trial && billing.platform_key === platformMainOrg)
      ? (billing.plan_key ?? null)
      : null;

  // Without their plan the picker would offer checkout as if on a trial.
  useEffect(() => {
    if (!needsPlan || !planFailed) return;
    dispatch(setOpenPricingModal(false));
    openBilling();
  }, [needsPlan, planFailed, dispatch, openBilling]);

  useEffect(() => {
    const onCreditsExhausted = (event: Event) => {
      event.preventDefault(); // handled: `reportCreditsExhausted` stays quiet
      const frame = (event as CustomEvent<CreditExhaustion | undefined>).detail;
      if (!frame || typeof frame !== "object") return;
      const now = Date.now();
      if (now - lastHandledAt.current < REPEAT_WINDOW_MS) return;
      lastHandledAt.current = now;
      void handle402Error({
        error: frame.error,
        message: frame.message,
        pricing_table: frame.pricing_table,
      });
    };
    document.addEventListener(CREDIT_EXHAUSTION_EVENT, onCreditsExhausted);
    return () =>
      document.removeEventListener(CREDIT_EXHAUSTION_EVENT, onCreditsExhausted);
  }, [handle402Error]);

  return (
    <>
      {planPicker && openPricingModal && (!needsPlan || planLoaded) && (
        <UpgradePackageModal
          open={openPricingModal}
          onClose={() => dispatch(setOpenPricingModal(false))}
          // Where Stripe sends the person back after checkout: the login page
          // with this app nested inside. The checkout appends a sign-in token
          // the login page consumes before returning here; the pricing session
          // refuses a return URL on a domain it does not allow, and the app's
          // own domain is not on that list.
          redirectUrl={loginReturnUrl()}
          mainPlatformKey={platformMainOrg}
          sourcePlatformKey={resolveAppTenant()}
          currentUserEmail={getUserEmail() ?? ""}
          currentPlanKey={isAdmin ? currentPlanKey : null}
          onPlanChanged={() => void refetch()}
          onAddCredits={
            isAdmin && onAddCredits
              ? () => {
                  dispatch(setOpenPricingModal(false));
                  onAddCredits();
                }
              : undefined
          }
        />
      )}
      {openContactAdminModal && (
        <ContactAdminModal
          isOpen={openContactAdminModal}
          onClose={() => dispatch(setOpenContactAdminModal(false))}
        />
      )}
      {openAppleRestrictionModal && (
        <AppleRestrictionModal
          isOpen={openAppleRestrictionModal}
          onClose={() => dispatch(setOpenAppleRestrictionModal(false))}
        />
      )}
    </>
  );
}

/** The status bar's Add credits: the plan picker with billing on, else Billing in Admin mode. */
export function useOpenPlanPicker() {
  const dispatch = useDispatch();
  const { stripeEnabled, openBillingTab } = useSubscriptionConfig();
  const { setAdminMode } = useAdminMode();
  return useCallback(() => {
    if (stripeEnabled) dispatch(setOpenPricingModal(true));
    else {
      setAdminMode(true);
      openBillingTab();
    }
  }, [stripeEnabled, openBillingTab, setAdminMode, dispatch]);
}
