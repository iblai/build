/**
 * Names Base derives (data-model.md): a project's name from its description, its slug, the
 * preview's generated subdomain, and the metadata keys of a project and its versions.
 */

/** data-model.md `Project.name`: at most 255 characters. */
export const NAME_MAX = 255;
/** data-model.md `Project.slug`, so `<slug>-preview` stays a 64-character hosting project name. */
export const SLUG = /^[a-z0-9](?:[a-z0-9-]{0,53}[a-z0-9])?$/;
/** data-model.md Validation: one DNS label, and none of the platform's reserved ones. */
export const SUBDOMAIN = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
export const RESERVED = new Set(["www", "api", "app", "admin", "mail", "smtp", "ns1", "ns2", "login", "auth", "ibl", "iblai"]);

const SHOWN = 60;

/** The project's name: the description's first line, cut on a word near 60 characters. */
export function nameFrom(description: string): string {
  const line = description.trim().split(/\r?\n/)[0].trim().replace(/[\s.,;:!?]+$/u, "");
  const chars = Array.from(line);
  let name = line;
  if (chars.length > SHOWN) {
    const cut = chars.slice(0, SHOWN).join("");
    // Back off to the last whole word, unless the cut already ends on one.
    const space = /\s/.test(chars[SHOWN]) ? cut.length : cut.lastIndexOf(" ");
    name = `${(space > 20 ? cut.slice(0, space) : cut).trimEnd()}…`;
  }
  return name ? name[0].toLocaleUpperCase() + name.slice(1) : "Untitled app";
}

/** `name`, or `name 2`, `name 3`… when the owner already has a project by that name. */
export function uniqueName(name: string, taken: Iterable<string>): string {
  const names = new Set(Array.from(taken, (n) => n.toLocaleLowerCase()));
  const base = Array.from(name).slice(0, NAME_MAX - 4).join("");
  if (!names.has(base.toLocaleLowerCase())) return base;
  for (let n = 2; ; n++) if (!names.has(`${base} ${n}`.toLocaleLowerCase())) return `${base} ${n}`;
}

/** A slug for `name`: ASCII letters, digits and dashes, at most 55 characters, cut at a whole word (PUB-11). */
export function slugFrom(name: string): string {
  const whole = name
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  const cut = whole.length > 55 ? whole.slice(0, 56) : whole;
  const word = cut.length > 55 ? cut.slice(0, cut.lastIndexOf("-")) : cut;
  const slug = (word || whole.slice(0, 55)).replace(/-+$/, "");
  return SLUG.test(slug) ? slug : "app";
}

/** data-model.md `Project.slug`: the name's slug, ending in the project's id so no two of an owner's projects share a hosting project. */
export function projectSlug(name: string, id: number): string {
  const tail = `-${id}`;
  return `${slugFrom(name).slice(0, 55 - tail.length).replace(/-+$/, "")}${tail}`;
}

/** A description's limit: the SDK's own cap on a prompt it sends for the page (data-model.md Validation). */
export const DESCRIPTION_MAX = 4000;

/** A preview subdomain no other platform is likely to hold; a 409 asks for another. */
export function previewSubdomain(slug: string, random = () => Math.random()): string {
  const tail = Array.from({ length: 6 }, () => "abcdefghijklmnopqrstuvwxyz0123456789"[Math.floor(random() * 36)]).join("");
  return `${slug.slice(0, 40).replace(/-+$/, "")}-preview-${tail}`;
}

/** Why `subdomain` cannot be published to, or null when it can (PUB-02). */
export function subdomainProblem(subdomain: string): "empty" | "format" | "reserved" | null {
  if (!subdomain) return "empty";
  if (!SUBDOMAIN.test(subdomain)) return "format";
  return RESERVED.has(subdomain) ? "reserved" : null;
}

/** data-model.md: the project's detail key in its owner's metadata. */
export const projectKey = (id: number | string) => `base:project:${id}`;
/** data-model.md: one key per version, so an append never rewrites the others. */
export const versionKey = (id: number | string, n: number) => `base:version:${id}:${n}`;
