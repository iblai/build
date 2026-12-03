// Sweeps what the journeys left on the test platform (quickstart.md; tasks.md T065): the admin
// test account's projects named `E2E …`, their preview and published hosting projects, and their
// records in that account's metadata. Nothing else: never another account's, never the platform.
//
//   pnpm e2e:sweep          # lists what it would remove
//   pnpm e2e:sweep --yes    # removes it
//
// It acts as the admin test account, with the session e2e/auth.setup.ts saved; it prints no token.
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

const here = dirname(fileURLToPath(import.meta.url));
const env = dotenv.parse(readFileSync(resolve(here, ".env.development")));
const org = env.PLAYWRIGHT_PLATFORM;
const dm = (process.env.E2E_DM_URL || "https://api.iblai.app/dm").replace(/\/+$/, "");
const act = process.argv.includes("--yes");

const fail = (message) => {
  console.error(`sweep: ${message}`);
  process.exit(1);
};
if (!org || org === "main") fail("PLAYWRIGHT_PLATFORM in e2e/.env.development names no test platform");

// The saved session: the DM token and the username, from the app's own localStorage.
let state;
try {
  state = JSON.parse(readFileSync(resolve(here, "../playwright/.auth/user-setup-chromium.json"), "utf8"));
} catch {
  fail("no saved admin session: run the journeys once (pnpm test:e2e) to sign in");
}
const stored = Object.fromEntries((state.origins ?? []).flatMap((o) => o.localStorage ?? []).map(({ name, value }) => [name, value]));
const token = stored.dm_token;
const me = JSON.parse(stored.userData ?? "{}").user_nicename;
if (!token || !me) fail("the saved admin session holds no DM token or username: sign in again with pnpm test:e2e");

async function call(method, path, json) {
  const init = { method, headers: { Authorization: `Token ${token}` } };
  if (json) Object.assign(init, { headers: { ...init.headers, "Content-Type": "application/json" }, body: JSON.stringify(json) });
  const res = await fetch(`${dm}${path}`, init);
  const text = await res.text();
  let body = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = text;
  }
  return { status: res.status, body };
}

const enc = encodeURIComponent;
const projects = [];
for (let offset = 0; ; offset += 100) {
  const { status, body } = await call("GET", `/api/ai-mentor/orgs/${enc(org)}/projects/?shared=true&limit=100&offset=${offset}`);
  if (status !== 200) fail(`listing projects answered ${status}`);
  projects.push(...body.results.filter((p) => p.owner_username === me && p.name.startsWith("E2E ")));
  if (!body.next) break;
}
const records = await call("GET", `/api/core/users/platform-metadata/?platform_key=${enc(org)}`);
if (records.status !== 200) fail(`reading the account's records answered ${records.status}`);
const metadata = records.body.metadata ?? {};

const hosting = `/api/ai-mentor/orgs/${enc(org)}/users/${enc(me)}/providers/vercel/hosting/deployment/`;
let removed = 0;
const problems = [];
for (const project of projects) {
  const detail = metadata[`base:project:${project.id}`];
  const keys = Object.keys(metadata).filter((k) => k === `base:project:${project.id}` || k.startsWith(`base:version:${project.id}:`));
  const pks = [detail?.preview?.hostingPk, detail?.published?.hostingPk].filter((pk) => Number.isInteger(pk) && pk > 0);
  console.log(`${act ? "removing" : "would remove"} project ${project.id} "${project.name}": hosting ${pks.join(", ") || "none"}, ${keys.length} record(s)`);
  if (!act) continue;
  for (const pk of pks) {
    const { status } = await call("DELETE", `${hosting}${pk}/`);
    if (status !== 204 && status !== 404) problems.push(`hosting ${pk}: ${status}`);
  }
  const gone = await call("DELETE", `/api/ai-mentor/orgs/${enc(org)}/users/${enc(me)}/projects/${project.id}/`);
  if (gone.status !== 204 && gone.status !== 404) problems.push(`project ${project.id}: ${gone.status}`);
  if (keys.length) {
    const cleared = await call("PATCH", `/api/core/users/platform-metadata/?platform_key=${enc(org)}`, { metadata: Object.fromEntries(keys.map((k) => [k, null])) });
    if (cleared.status !== 200) problems.push(`records of ${project.id}: ${cleared.status}`);
  }
  removed++;
}
console.log(`${projects.length} E2E project(s) of the admin test account on ${org}${act ? `; removed ${removed}` : "; run with --yes to remove them"}`);
if (problems.length) fail(`the platform refused:\n  ${problems.join("\n  ")}`);
