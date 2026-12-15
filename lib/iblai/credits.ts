/**
 * Out of credits, as one DOM event: the providers' REST 402s, Base's own calls, the builder chat
 * and an embedded agent all hand theirs to `CreditExhaustionHandler` this way (spec 008). The
 * first two are iblai/base#323's handler's, here so non-React code can dispatch.
 */

/**
 * The DOM event `<agent-ai>` dispatches for an embedded agent's
 * `credits.exhausted` frame (`CREDIT_EXHAUSTION_EVENT` in `@iblai/agent-ai`;
 * spelled out here so this chunk does not load the web component for a string).
 */
export const CREDIT_EXHAUSTION_EVENT = "creditsexhausted";

/** Hands a 402 to the mounted handler as that event; `<Chat>`'s `on402Error`. */
export function reportCreditsExhausted(data?: Record<string, unknown>) {
  const unhandled = document.dispatchEvent(
    new CustomEvent(CREDIT_EXHAUSTION_EVENT, {
      cancelable: true,
      detail: { type: "credits.exhausted", ...data },
    }),
  );
  if (unhandled) {
    console.error(
      "[ibl.ai] Out of credits, but no CreditExhaustionHandler is mounted.",
    );
  }
}

/** An item paywall's 402 (`has_access`, `item_type`, `pricing`): the monetization flows', not credits. */
export function isItemPaywall(body: unknown): boolean {
  return (
    !!body &&
    typeof body === "object" &&
    ("has_access" in body || "item_type" in body || "pricing" in body)
  );
}
