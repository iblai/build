/**
 * A version's archive (research.md R-C5): the zip the agent shared, read back as its owner.
 * No skill documents this route; it is the DM's artifact detail. Never a guess: a missing,
 * oversized or unreadable archive fails with its reason.
 */
import { dmFetch } from "./dm";
import { ARCHIVE_CAP } from "./prompts";

type ArtifactBody = {
  binary_content?: string | null;
  binary_url?: string | null;
  is_binary?: boolean;
  metadata?: { binary_size?: number } | null;
};

export class ArchiveProblem extends Error {
  constructor(readonly reason: "tooLarge" | "missing" | "unreadable") {
    super(`archive ${reason}`);
    this.name = "ArchiveProblem";
  }
}

const zip = (bytes: Uint8Array<ArrayBuffer>) => {
  if (bytes.byteLength > ARCHIVE_CAP) throw new ArchiveProblem("tooLarge");
  return new Blob([bytes], { type: "application/zip" });
};

/** The zip of artifact `id`, owned by `owner` on `org`: its bytes inline, else from its address. */
export async function readArchive(org: string, owner: string, id: number): Promise<Blob> {
  const enc = encodeURIComponent;
  const body = await dmFetch<ArtifactBody>(`/api/ai-mentor/orgs/${enc(org)}/users/${enc(owner)}/artifacts/${id}/`);
  if ((body.metadata?.binary_size ?? 0) > ARCHIVE_CAP) throw new ArchiveProblem("tooLarge");
  if (!body.is_binary) throw new ArchiveProblem("missing");
  if (body.binary_content) return zip(Uint8Array.from(atob(body.binary_content), (c) => c.charCodeAt(0)));
  if (body.binary_url) {
    // The address is the media bucket's; its CORS is unknown (plan.md Risks), so a refusal is loud.
    const res = await fetch(body.binary_url).catch(() => null);
    if (res?.ok) return zip(new Uint8Array(await res.arrayBuffer()));
  }
  throw new ArchiveProblem("unreadable");
}
