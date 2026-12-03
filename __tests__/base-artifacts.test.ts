import { afterEach, describe, expect, it, vi } from "vitest";
import { ArchiveProblem, readArchive } from "../lib/base/artifacts";
import { fakePlatform } from "./fake-platform";

describe("reading a version's archive", () => {
  afterEach(() => vi.unstubAllGlobals());
  const artifact = (body: object) => fakePlatform([["GET", /\/users\/ada\/artifacts\/123\/$/, () => ({ body })]]);

  it("decodes the inline bytes as a zip", async () => {
    artifact({ is_binary: true, binary_content: btoa("PK\u0003\u0004zip"), metadata: { binary_size: 7 } });
    const zip = await readArchive("acme", "ada", 123);
    expect(zip.type).toBe("application/zip");
    expect(await zip.text()).toBe("PK\u0003\u0004zip");
  });

  it("refuses an archive over 5 MiB, a text artifact and one with no bytes", async () => {
    artifact({ is_binary: true, binary_content: "", metadata: { binary_size: 6 * 1024 * 1024 } });
    await expect(readArchive("acme", "ada", 123)).rejects.toMatchObject({ reason: "tooLarge" });
    artifact({ is_binary: false, content: "hello" });
    await expect(readArchive("acme", "ada", 123)).rejects.toMatchObject({ reason: "missing" });
    artifact({ is_binary: true, binary_content: null, binary_url: null });
    await expect(readArchive("acme", "ada", 123)).rejects.toBeInstanceOf(ArchiveProblem);
  });

  it("falls back to the archive's address, and fails loudly when that is refused", async () => {
    const calls = fakePlatform([
      ["GET", /artifacts\/123\/$/, () => ({ body: { is_binary: true, binary_content: null, binary_url: "https://media.example/v.zip" } })],
      ["GET", /media\.example/, () => ({ body: "zipbytes" })],
    ]);
    expect(await (await readArchive("acme", "ada", 123)).text()).toBe('"zipbytes"');
    expect(calls[1].url).toBe("https://media.example/v.zip");

    fakePlatform([
      ["GET", /artifacts\/123\/$/, () => ({ body: { is_binary: true, binary_url: "https://media.example/v.zip" } })],
      ["GET", /media\.example/, () => ({ status: 403, body: {} })],
    ]);
    await expect(readArchive("acme", "ada", 123)).rejects.toMatchObject({ reason: "unreadable" });
  });
});
