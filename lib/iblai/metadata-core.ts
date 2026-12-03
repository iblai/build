/**
 * Pure helpers for the app's metadata namespace (`metadata.apps[APP_SLUG]`) and
 * per-user metadata records. No React, no SDK — unit-tested in
 * __tests__/metadata.test.ts and re-exported by lib/iblai/metadata.ts.
 */
import config from "./config";
import { dmFetch } from "../base/dm";

/** Keys under which this app's data lives: `metadata.apps[APP_SLUG]`. */
export const APP_SLUG = slugify(config.appName() || "base");

export function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "app";
}

export type Metadata = Record<string, unknown>;

export function readAppNamespace(metadata: unknown): Metadata {
  const apps = (metadata as { apps?: Record<string, unknown> } | null)?.apps;
  const mine = apps?.[APP_SLUG];
  return mine && typeof mine === "object" ? (mine as Metadata) : {};
}

/** Merge `patch` into `metadata.apps[APP_SLUG]`, dropping `remove` keys, without touching anything else. */
export function mergeAppNamespace(metadata: unknown, patch: Metadata, remove: string[] = []): Metadata {
  const root = metadata && typeof metadata === "object" ? { ...(metadata as Metadata) } : {};
  const apps = { ...(root.apps as Record<string, unknown> | undefined) };
  const mine: Metadata = { ...readAppNamespace(root), ...patch };
  for (const k of remove) delete mine[k];
  apps[APP_SLUG] = mine;
  root.apps = apps;
  return root;
}

const metadataPath = (org: string, username?: string) =>
  `/api/core/users/platform-metadata/?platform_key=${encodeURIComponent(org)}` +
  (username ? `&username=${encodeURIComponent(username)}` : "");

/** A user's per-user metadata on `org`; another user's needs that platform's admin (research.md R-D1). */
export async function readUserMetadata(org: string, username?: string): Promise<Metadata> {
  const body = await dmFetch<{ metadata?: Metadata | null } | null>(metadataPath(org, username));
  return body?.metadata ?? {};
}

/** Write one top-level key of the signed-in user's metadata; PATCH merges top-level keys (research.md R-D2). */
export function writeUserMetadataKey(org: string, key: string, value: unknown): Promise<unknown> {
  return dmFetch(metadataPath(org), { method: "PATCH", json: { metadata: { [key]: value } } });
}

