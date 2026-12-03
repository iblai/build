/**
 * The signed-in admin's own calls to the platform. The session token the SDK
 * keeps after sign-in goes as `Authorization: Token …`; the app holds no
 * platform token, so the platform alone decides what this user may do.
 */
import config from "@/lib/iblai/config";

export type AgentSummary = { unique_id: string; name: string; description?: string };

export class AdminRequestError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
    this.name = "AdminRequestError";
  }
}

export const sessionToken = () =>
  typeof window === "undefined" ? "" : (localStorage.getItem("dm_token") ?? "");

/** `path` is a DM path, starting with `/api/`. */
export async function adminFetch<T = unknown>(
  path: string,
  init: Omit<RequestInit, "headers" | "body"> & { headers?: Record<string, string>; json?: unknown } = {},
): Promise<T> {
  const { json, headers, ...rest } = init;
  const token = sessionToken();
  const res = await fetch(`${config.dmUrl()}${path}`, {
    ...rest,
    headers: {
      ...(token && { Authorization: `Token ${token}` }),
      ...(json !== undefined && { "Content-Type": "application/json" }),
      ...headers,
    },
    ...(json !== undefined && { body: JSON.stringify(json) }),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok)
    throw new AdminRequestError(res.status, data?.error ?? data?.detail ?? `Request failed (${res.status})`);
  return data as T;
}
