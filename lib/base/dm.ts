/**
 * The browser's one DM client (contracts/platform-endpoints.md): the signed-in user's
 * session token, JSON or multipart bodies, and every refusal classified as a `kind`
 * the UI names from the `Errors` catalog (FR-027). Base holds no platform API token.
 */

// Relative imports (not @/): vitest resolves no alias for lib files.
import { tokenRefreshUrl } from "../iblai/auth-utils";
import config from "../iblai/config";
import { isItemPaywall, reportCreditsExhausted } from "../iblai/credits";
import { signInIfSessionEnded } from "../iblai/session-check";

export type ErrorKind =
  | "invalid"
  | "signedOut"
  | "credits"
  | "forbidden"
  | "notFound"
  | "conflict"
  | "spendCap"
  | "busy"
  | "server"
  | "network";

/** A refusal or failure from the platform, with what the UI needs to name it. */
export class PlatformError extends Error {
  constructor(
    readonly status: number,
    readonly kind: ErrorKind,
    readonly body: unknown,
  ) {
    super(`platform ${status || "unreachable"}: ${kind}`);
    this.name = "PlatformError";
  }
}

const KIND_BY_STATUS: Record<number, ErrorKind> = {
  400: "invalid",
  401: "signedOut",
  402: "credits",
  403: "forbidden",
  404: "notFound",
  409: "conflict",
};

/** The kind of a refusal with `status` and `body`; 0 is an unreachable platform, a 429 a spend cap only when it says so. */
export const kindOf = (status: number, body?: unknown): ErrorKind =>
  status === 0
    ? "network"
    : status === 429
      ? (body as { error_code?: unknown } | null)?.error_code === "spend_cap_exceeded"
        ? "spendCap"
        : "busy"
      : (KIND_BY_STATUS[status] ?? (status >= 500 ? "server" : "invalid"));

/** The kind of any failure: Base's own call's, a data-layer query's (`{ status, data }`, a string status when it never landed), else `server`. */
export function errorKind(error: unknown): ErrorKind {
  if (error instanceof PlatformError) return error.kind;
  const { status, data } = (error ?? {}) as { status?: unknown; data?: unknown };
  if (typeof status === "number") return kindOf(status, data);
  return status === "FETCH_ERROR" ? "network" : "server";
}

type Init = { method?: string; json?: unknown; form?: FormData };

/** Back through the sign-in service to this page, as the providers' expired-session refresh does. */
function signInAgain() {
  window.location.href = tokenRefreshUrl();
}

/** Call the DM at `path` (from `/api/…`) as the signed-in user. */
export async function dmFetch<T = unknown>(path: string, init: Init = {}): Promise<T> {
  const token = localStorage.getItem("dm_token");
  if (!token) throw new PlatformError(401, "signedOut", null);

  const hasJson = init.json !== undefined;
  let res: Response;
  try {
    res = await fetch(`${config.dmUrl()}${path}`, {
      method: init.method ?? (hasJson || init.form ? "POST" : "GET"),
      headers: {
        Authorization: `Token ${token}`,
        ...(hasJson ? { "Content-Type": "application/json" } : {}),
      },
      body: hasJson ? JSON.stringify(init.json) : init.form,
    });
  } catch {
    throw new PlatformError(0, "network", null);
  }

  const text = await res.text();
  let body: unknown = null;
  if (text) {
    try {
      body = JSON.parse(text);
    } catch {
      body = text;
    }
  }
  if (!res.ok) {
    // Out of credits: the admin's next step opens too; an item paywall is the monetization flows' (FR-010).
    if (res.status === 402 && !isItemPaywall(body)) {
      reportCreditsExhausted(body && typeof body === "object" ? (body as Record<string, unknown>) : undefined);
    }
    // A dead session is answered 403 on most views: sign in again only when the check says it ended (FR-020).
    if ((res.status === 401 || res.status === 403) && (await signInIfSessionEnded(config.dmUrl(), signInAgain))) {
      throw new PlatformError(401, "signedOut", body);
    }
    throw new PlatformError(res.status, kindOf(res.status, body), body);
  }
  return body as T;
}

/** The first error the platform gave for `field` in a 400 body, if any. */
export function fieldError(error: unknown, field: string): string | undefined {
  if (!(error instanceof PlatformError) || !error.body || typeof error.body !== "object") return;
  const value = (error.body as Record<string, unknown>)[field];
  if (Array.isArray(value)) return typeof value[0] === "string" ? value[0] : undefined;
  return typeof value === "string" ? value : undefined;
}
