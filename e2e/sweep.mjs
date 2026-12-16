// Sweeps what a Chrome pass left on the test platform (quickstart.md; tasks.md T065): the signed-in
// E2E account's projects named `E2E …`, their preview and published hosting projects, and their
// records in that account's metadata. Nothing else: never another account's, never the platform.
//
// Run it through Claude in Chrome's JavaScript tool, in a freshly loaded tab of the test platform
// (/platform/<key>/…) signed in as an E2E test account. As written it lists what it would remove;
// `(true)` on the last line removes it, on the maintainer's word. It returns no token.
await (async (remove) => {
  if (typeof window === "undefined") throw new Error("sweep: run this in a tab of the test platform, through Claude in Chrome's JavaScript tool");
  const org = decodeURIComponent(location.pathname.match(/^\/platform\/([^/]+)/)?.[1] ?? "");
  if (!org || org === "main") throw new Error("sweep: open a page of the test platform (/platform/<key>/…) first; main is never swept");
  const token = localStorage.getItem("dm_token");
  const me = JSON.parse(localStorage.getItem("userData") ?? "{}").user_nicename ?? "";
  if (!token) throw new Error("sweep: this tab holds no session; the E2E account signs in by hand first");
  if (!me.startsWith("e2e-")) throw new Error("sweep: this tab is not signed in as an E2E test account; pick its profile under /chrome");
  const dm = "https://api.iblai.app/dm"; // config.dmUrl() on iblai.app
  const enc = encodeURIComponent;

  const call = async (method, path, json) => {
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
  };

  const projects = [];
  for (let offset = 0; ; offset += 100) {
    const { status, body } = await call("GET", `/api/ai-mentor/orgs/${enc(org)}/projects/?shared=true&limit=100&offset=${offset}`);
    if (status !== 200) throw new Error(`sweep: listing projects answered ${status}`);
    projects.push(...body.results.filter((p) => p.owner_username === me && p.name.startsWith("E2E ")));
    if (!body.next) break;
  }
  const records = await call("GET", `/api/core/users/platform-metadata/?platform_key=${enc(org)}`);
  if (records.status !== 200) throw new Error(`sweep: reading the account's records answered ${records.status}`);
  const metadata = records.body.metadata ?? {};

  const hosting = `/api/ai-mentor/orgs/${enc(org)}/users/${enc(me)}/providers/vercel/hosting/deployment/`;
  const found = [];
  const problems = [];
  let removed = 0;
  for (const project of projects) {
    const detail = metadata[`base:project:${project.id}`];
    const keys = Object.keys(metadata).filter((k) => k === `base:project:${project.id}` || k.startsWith(`base:version:${project.id}:`));
    const pks = [detail?.preview?.hostingPk, detail?.published?.hostingPk].filter((pk) => Number.isInteger(pk) && pk > 0);
    found.push({ id: project.id, name: project.name, hosting: pks, records: keys.length });
    if (!remove) continue;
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
  if (problems.length) throw new Error(`sweep: the platform refused:\n  ${problems.join("\n  ")}`);
  return { platform: org, account: me, remove, projects: found, removed };
})(false);
