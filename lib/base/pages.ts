/**
 * A version's pages (PREV-02): the routes of the archive's `app/**\/page.tsx` entries, read from
 * the zip's central directory with the browser's own APIs. Only the names are read; nothing is
 * unpacked.
 */

const END_OF_DIRECTORY = 0x06054b50;
const DIRECTORY_ENTRY = 0x02014b50;

export class UnreadableZip extends Error {
  constructor() {
    super("unreadable zip");
    this.name = "UnreadableZip";
  }
}

/** Every entry name in `zip`'s central directory. */
export async function entryNames(zip: Blob): Promise<string[]> {
  const bytes = new DataView(await zip.arrayBuffer());
  // The end-of-directory record sits in the last 22 bytes plus a comment of up to 65,535.
  let end = -1;
  for (let at = bytes.byteLength - 22; at >= Math.max(0, bytes.byteLength - 22 - 0xffff); at--) {
    if (bytes.getUint32(at, true) === END_OF_DIRECTORY) {
      end = at;
      break;
    }
  }
  if (end < 0) throw new UnreadableZip();
  const count = bytes.getUint16(end + 10, true);
  let at = bytes.getUint32(end + 16, true);
  const names: string[] = [];
  const text = new TextDecoder();
  for (let i = 0; i < count; i++) {
    if (at + 46 > bytes.byteLength || bytes.getUint32(at, true) !== DIRECTORY_ENTRY) throw new UnreadableZip();
    const nameLength = bytes.getUint16(at + 28, true);
    const extraLength = bytes.getUint16(at + 30, true);
    const commentLength = bytes.getUint16(at + 32, true);
    names.push(text.decode(new Uint8Array(bytes.buffer, bytes.byteOffset + at + 46, nameLength)));
    at += 46 + nameLength + extraLength + commentLength;
  }
  return names;
}

const PAGE = /^app\/(?:(.*)\/)?page\.(?:tsx|ts|jsx|js|mdx)$/;
/** A segment no typed address reaches: dynamic, private, a parallel slot, or intercepting. */
const untypable = (segment: string) => /^[[_@]/.test(segment) || /^\(\.{1,3}\)/.test(segment);

/** The address of an App Router page file, or null for one a builder cannot type: dynamic, private, parallel or intercepting. */
export function routeOf(entry: string): string | null {
  const match = PAGE.exec(entry);
  if (!match) return null;
  const segments = (match[1] ?? "").split("/").filter(Boolean);
  if (segments.some(untypable)) return null;
  // Route groups name no segment of the address.
  return `/${segments.filter((s) => !/^\(.*\)$/.test(s)).join("/")}`;
}

/** The version's pages, `/` first, then by address. */
export async function pagesOf(zip: Blob): Promise<string[]> {
  const routes = new Set((await entryNames(zip)).map(routeOf).filter((r): r is string => r !== null));
  return [...routes].sort((a, b) => (a === "/" ? -1 : b === "/" ? 1 : a.localeCompare(b)));
}
