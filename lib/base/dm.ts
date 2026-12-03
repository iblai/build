/**
 * The browser's one DM client (contracts/platform-endpoints.md): the signed-in user's
 * session token, JSON or multipart bodies, and every refusal classified as a `kind`
 * the UI names from the `Errors` catalog (FR-027). Base holds no platform API token.
 */

// Relative import (not @/): vitest resolves no alias for lib files.
import config from "../iblai/config";

export type ErrorKind =
  | "invalid"
  | "signedOut"
  | "credits"
  | "forbidden"
  | "notFound"
  | "conflict"
  | "spendCap"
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
  429: "spendCap",
};

/** The kind of a refusal with `status`; 0 is an unreachable platform. */
export const kindOf = (status: number): ErrorKind =>
  status === 0 ? "network" : (KIND_BY_STATUS[status] ?? (status >= 500 ? "server" : "invalid"));

type Init = { method?: string; json?: unknown; form?: FormData };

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
  if (!res.ok) throw new PlatformError(res.status, kindOf(res.status), body);
  return body as T;
}

/** The first error the platform gave for `field` in a 400 body, if any. */
export function fieldError(error: unknown, field: string): string | undefined {
  if (!(error instanceof PlatformError) || !error.body || typeof error.body !== "object") return;
  const value = (error.body as Record<string, unknown>)[field];
  if (Array.isArray(value)) return typeof value[0] === "string" ? value[0] : undefined;
  return typeof value === "string" ? value : undefined;
}
