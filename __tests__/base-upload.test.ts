import { afterEach, describe, expect, it, vi } from "vitest";
import { StarterProblem, starterFile, starterRefusal } from "../lib/base/upload";

afterEach(() => vi.unstubAllGlobals());

const serve = (reply: () => Promise<Response>) => vi.stubGlobal("fetch", vi.fn<(url: string) => Promise<Response>>(reply));

describe("the starter upload", () => {
  it("encodes the starter zip as base64 text under the name the agent looks for", async () => {
    // Larger than one 0x8000 chunk, so the encoding crosses a chunk boundary.
    const bytes = Uint8Array.from({ length: 0x8000 + 3 }, (_, i) => i % 256);
    serve(async () => new Response(bytes));
    const file = await starterFile();
    expect(fetch).toHaveBeenCalledWith("/base-starter.zip");
    expect([file.name, file.type]).toEqual(["base-starter.zip.b64.txt", "text/plain"]);
    expect(Uint8Array.from(atob(await file.text()), (c) => c.charCodeAt(0))).toEqual(bytes);
  });

  it("fails loudly when the starter does not load", async () => {
    serve(async () => new Response("", { status: 404 }));
    await expect(starterFile()).rejects.toMatchObject({ reason: "load" });
    serve(() => Promise.reject(new TypeError("offline")));
    await expect(starterFile()).rejects.toBeInstanceOf(StarterProblem);
  });

  it("names the SDK's refusals: the platform's, and a failed upload", () => {
    expect(starterRefusal("Failed to get upload URL for base-starter.zip.b64.txt").reason).toBe("refused");
    expect(starterRefusal("base-starter.zip.b64.txt can't be used with this agent. Remove it to send your message.").reason).toBe("refused");
    expect(starterRefusal("Failed to upload base-starter.zip.b64.txt").reason).toBe("upload");
  });
});
