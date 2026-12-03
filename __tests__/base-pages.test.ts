import { describe, expect, it } from "vitest";
import { UnreadableZip, entryNames, pagesOf, routeOf } from "../lib/base/pages";

/** A stored (uncompressed) zip of empty files named `names`, with an optional archive comment. */
function zipOf(names: string[], comment = ""): Blob {
  const text = new TextEncoder();
  const local: Uint8Array<ArrayBuffer>[] = [];
  const central: Uint8Array<ArrayBuffer>[] = [];
  let offset = 0;
  for (const name of names) {
    const bytes = text.encode(name);
    const head = new DataView(new ArrayBuffer(30 + bytes.length));
    head.setUint32(0, 0x04034b50, true);
    head.setUint16(26, bytes.length, true);
    new Uint8Array(head.buffer).set(bytes, 30);
    local.push(new Uint8Array(head.buffer));
    const entry = new DataView(new ArrayBuffer(46 + bytes.length));
    entry.setUint32(0, 0x02014b50, true);
    entry.setUint16(28, bytes.length, true);
    entry.setUint32(42, offset, true);
    new Uint8Array(entry.buffer).set(bytes, 46);
    central.push(new Uint8Array(entry.buffer));
    offset += head.byteLength;
  }
  const size = central.reduce((n, b) => n + b.byteLength, 0);
  const note = new Uint8Array(text.encode(comment));
  const end = new DataView(new ArrayBuffer(22 + note.length));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, names.length, true);
  end.setUint16(10, names.length, true);
  end.setUint32(12, size, true);
  end.setUint32(16, offset, true);
  end.setUint16(20, note.length, true);
  new Uint8Array(end.buffer).set(note, 22);
  return new Blob([...local, ...central, new Uint8Array(end.buffer)]);
}

describe("a version's pages", () => {
  it("reads every entry name from the central directory, past an archive comment", async () => {
    await expect(entryNames(zipOf(["package.json", "app/page.tsx"], "made by Base"))).resolves.toEqual(["package.json", "app/page.tsx"]);
  });

  it("turns page files into the addresses a builder can type", () => {
    expect(routeOf("app/page.tsx")).toBe("/");
    expect(routeOf("app/(app)/agents/page.tsx")).toBe("/agents");
    expect(routeOf("app/admin/users/page.jsx")).toBe("/admin/users");
    expect(routeOf("app/docs/page.mdx")).toBe("/docs");
    for (const hidden of ["app/[id]/page.tsx", "app/_parts/page.tsx", "app/@modal/page.tsx", "app/(..)photo/page.tsx", "app/layout.tsx", "components/page.tsx", "app/page.css"]) {
      expect(routeOf(hidden)).toBeNull();
    }
  });

  it("lists each page once, the home page first", async () => {
    const zip = zipOf(["app/setup/page.tsx", "app/(app)/page.tsx", "app/(app)/agents/page.tsx", "app/(admin)/agents/page.tsx", "app/(app)/agents/[id]/page.tsx", "lib/x.ts"]);
    await expect(pagesOf(zip)).resolves.toEqual(["/", "/agents", "/setup"]);
  });

  it("fails loudly on bytes that are not a zip", async () => {
    await expect(entryNames(new Blob([new Uint8Array(40)]))).rejects.toBeInstanceOf(UnreadableZip);
    const cut = await zipOf(["app/page.tsx"]).arrayBuffer();
    // The directory points past the end.
    const view = new DataView(cut);
    view.setUint32(cut.byteLength - 6, 9_999, true);
    await expect(entryNames(new Blob([cut]))).rejects.toBeInstanceOf(UnreadableZip);
  });
});
