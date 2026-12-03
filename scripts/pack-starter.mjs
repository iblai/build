// Zips starter/ into public/base-starter.zip, the app every project starts from
// (research.md R-B2, R-B8). Runs before `next dev` and `next build`; Node's own
// deflate, so a build machine needs no `zip`.
import { mkdirSync, readFileSync, readdirSync, realpathSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { deflateRawSync } from "node:zlib";

/** The cap of a version archive (data-model.md `Version.artifactId`). */
export const CAP = 5 * 1024 * 1024;

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};

/** What a local run of the starter leaves behind, never part of the app. */
const LOCAL = /^(node_modules|\.next|.*\.tsbuildinfo)$/;

/** Every file under `dir`, as sorted `/`-separated paths. */
export function listFiles(dir, root = dir) {
  return readdirSync(dir, { withFileTypes: true })
    .filter((e) => !LOCAL.test(e.name))
    .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
    .flatMap((e) =>
      e.isDirectory() ? listFiles(join(dir, e.name), root) : [relative(root, join(dir, e.name)).split(sep).join("/")],
    );
}

/** A deflated zip of every file under `dir`, dated 1980-01-01 so the same files give the same bytes. */
export function zipDir(dir) {
  const parts = [];
  const central = [];
  let offset = 0;
  for (const name of listFiles(dir)) {
    const data = readFileSync(join(dir, name));
    const packed = deflateRawSync(data, { level: 9 });
    const path = Buffer.from(name, "utf8");
    // Shared by both headers: version 2.0, UTF-8 names, deflate, the date, CRC and sizes.
    const fields = Buffer.alloc(26);
    fields.writeUInt16LE(20, 0);
    fields.writeUInt16LE(0x0800, 2);
    fields.writeUInt16LE(8, 4);
    fields.writeUInt16LE(0x21, 8);
    fields.writeUInt32LE(crc32(data), 10);
    fields.writeUInt32LE(packed.length, 14);
    fields.writeUInt32LE(data.length, 18);
    fields.writeUInt16LE(path.length, 22);
    const local = Buffer.concat([u32(0x04034b50), fields, path]);
    // Comment length, disk, internal and external attributes, then the local header's offset.
    const tail = Buffer.alloc(14);
    tail.writeUInt32LE(offset, 10);
    central.push(Buffer.concat([u32(0x02014b50), u16(20), fields, tail, path]));
    parts.push(local, packed);
    offset += local.length + packed.length;
  }
  const directory = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(central.length, 8);
  end.writeUInt16LE(central.length, 10);
  end.writeUInt32LE(directory.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...parts, directory, end]);
}

const u16 = (n) => {
  const b = Buffer.alloc(2);
  b.writeUInt16LE(n);
  return b;
};
const u32 = (n) => {
  const b = Buffer.alloc(4);
  b.writeUInt32LE(n);
  return b;
};

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = fileURLToPath(new URL("..", import.meta.url));
  const zip = zipDir(join(root, "starter"));
  if (zip.length > CAP) {
    console.error(`starter/ zips to ${zip.length} bytes, over the ${CAP}-byte cap of a version archive.`);
    process.exit(1);
  }
  mkdirSync(join(root, "public"), { recursive: true });
  writeFileSync(join(root, "public", "base-starter.zip"), zip);
  console.log(`public/base-starter.zip: ${zip.length} bytes`);
}
