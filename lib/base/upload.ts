/**
 * The starter upload (research.md R-B8, R-B9): Base's starter as one `text/plain` file, attached
 * to a project's first request through web-utils `useChatFileUpload`. A refusal is named, never
 * retried as another type.
 */
import { STARTER_UPLOAD } from "./prompts";

export class StarterProblem extends Error {
  constructor(readonly reason: "load" | "refused" | "upload") {
    super(`starter ${reason}`);
    this.name = "StarterProblem";
  }
}

/** Base's starter zip, base64-encoded as the text upload the agent restores from. */
export async function starterFile(): Promise<File> {
  const res = await fetch("/base-starter.zip").catch(() => null);
  if (!res?.ok) throw new StarterProblem("load");
  const bytes = new Uint8Array(await res.arrayBuffer());
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return new File([btoa(binary)], STARTER_UPLOAD, { type: "text/plain" });
}

/** `useChatFileUpload`'s error message → the problem: the platform refused the file, or the upload failed. */
export const starterRefusal = (message: string) =>
  new StarterProblem(message.startsWith("Failed to upload") ? "upload" : "refused");
