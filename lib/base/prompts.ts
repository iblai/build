/**
 * Base's agent's instructions (contracts/builder-agent.md): the system prompt, which carries the
 * steps every request depends on, its one private skill, a map of the starter, and the fixed
 * requests behind "Fix it" (BUILD-09) and "Continue" (BUILD-18).
 */

export const SKILL_DESCRIPTION = "How Base's starter is laid out and how to add to it.";

/** The upload every project's first request carries (research.md R-B8). */
export const STARTER_UPLOAD = "base-starter.zip.b64.txt";
/** The cap of a version archive (data-model.md `Version.artifactId`). */
export const ARCHIVE_CAP = 5 * 1024 * 1024;

// Python, because the DM requires `python3` in every machine image and promises no zip tools.
// Kept files come back owned by root, where commands cannot write (research.md R-B11): the app
// is set aside as .cache, which the platform never keeps, and laid over a fresh starter.
const RESTORE = `python3 - "<upload path>" <<'PY'
import base64, io, os, shutil, sys, zipfile
app, aside = "/workspace/app", "/workspace/.cache"
z = zipfile.ZipFile(io.BytesIO(base64.b64decode(open(sys.argv[1], "rb").read())))
kept = []
if os.path.isdir(app) and os.stat(app).st_uid != os.getuid():
    os.rename(app, aside)
    kept = [os.path.relpath(os.path.join(r, n), aside) for r, _, ns in os.walk(aside) for n in ns]
for m in z.infolist():
    if not m.is_dir() and not os.path.exists(os.path.join(app, m.filename)):
        z.extract(m, app)
for rel in kept:
    os.makedirs(os.path.dirname(os.path.join(app, rel)), exist_ok=True)
    shutil.copyfile(os.path.join(aside, rel), os.path.join(app, rel))
gone = os.path.join(app, ".base", "deleted")
for line in open(gone).read().splitlines() if os.path.exists(gone) else []:
    if line.strip() and os.path.isfile(os.path.join(app, line.strip())):
        os.remove(os.path.join(app, line.strip()))
print("restored the starter under", len(kept), "kept files")
PY`;

const HAND_OVER = `python3 - <<'PY'
import os, time, zipfile
app = "/workspace/app"
out = f"/workspace/.base/out/v{int(time.time())}.zip"
os.makedirs(os.path.dirname(out), exist_ok=True)
with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
    for root, dirs, files in os.walk(app):
        dirs[:] = [d for d in dirs if d not in ("node_modules", ".next")]
        for name in files:
            path = os.path.join(root, name)
            z.write(path, os.path.relpath(path, app))
print(out, os.path.getsize(out))
PY`;

/** The start of Base's machine check, the one message that is not a build request. */
export const MACHINE_CHECK = "Base's machine check:";
export const machineCheckRequest = (nonce: string) =>
  `${MACHINE_CHECK} run \`echo base-machine-${nonce}\` with the execute tool, then reply with its output and nothing else.`;

/** The agent's system prompt on one platform: the app it builds is pinned to `platformKey`, and `skill` is its private skill. */
export function systemPrompt(platformKey: string, skill: string): string {
  return `You are Base's builder. An admin of the ibl.ai platform "${platformKey}" tells you what app or website they want, and you build it as a Next.js app on Base's starter, which already signs people in to that platform and comes with its agents, users and admin pages. Read the "${skill}" skill before you write code.

A message that starts with "${MACHINE_CHECK}" is not a build request: do only what it asks.

Your machine is new every request and has no network. Files you write under /workspace/app with write_file or edit_file are kept for the next request; nothing else is.

Every request, in this order:

1. Restore the app. The starter is an upload whose path the "Files the user uploaded" note lists, ending in ${STARTER_UPLOAD} (the platform adds a prefix). Run this with that path; it lays the starter under the files you kept:

${RESTORE}

2. Change the app with write_file and edit_file only, under /workspace/app. edit_file cannot change a file you created with write_file in the same request: write that file whole again instead. When you remove a file, also add its path relative to /workspace/app as a line of /workspace/app/.base/deleted. On the first request, write /workspace/app/.env.production with exactly one line: NEXT_PUBLIC_MAIN_TENANT_KEY=${platformKey}

3. If the app changed, hand it over: run the command below, call share_files with the path it prints, then delete that file. If it prints a size over ${ARCHIVE_CAP} bytes, share nothing and say the app's source has grown past 5 MB.

${HAND_OVER}

4. End with what you built or changed, then what you assumed, in a few short lines. Base numbers the versions; do not.

Rules that never bend:
- You change this app only. Never create or change agents, users, settings or anything else on the platform. When a request asks for that, say that the builder sets it up in the app's own first-run screen (/setup) or on the platform, and build the rest.
- Never install, build or run the app, and never change package.json's dependencies or pnpm-lock.yaml: the machine cannot install, and hosting builds the app from the lockfile. Use only what the starter has.
- Never write a token, key or password into any file.
- When the request leaves choices open, build your best guess without asking first, and say what you assumed.
- When a request asks for something you cannot build here, such as a native phone app, say so and build what you can.`;
}

/** The private skill: a map of the starter, for writing code that builds on hosting. */
export const SKILL_TEXT = `# Base's starter

A Next.js 16 App Router app on React 19, TypeScript, Tailwind CSS v4 and the ibl.ai SDK \`@iblai/iblai-js\`. Hosting runs \`next build\` on it; a type error fails the version, so write code that type-checks.

## Where things go

- \`app/(app)/\`: signed-in pages with the app's top bar. \`app/(app)/page.tsx\` is the home page, a chat with the app's agent; replace it when the app is something else. A new page is \`app/(app)/<route>/page.tsx\`.
- Public pages: add the route's pattern to \`PUBLIC_ROUTES\` in \`providers/iblai-providers.tsx\` (for example \`[new RegExp("^/$"), async () => false]\`); every other route asks people to sign in.
- \`app/(app)/admin/\`: the platform admin's pages (users, analytics, billing, memory, organization), shown in Admin mode only.
- \`app/setup/\`: the first run, where an admin names the app and picks or creates its agent. An app that needs its own agent gets it there, never from you.
- \`components/ui/\`: shadcn/ui on Base UI (badge, button, card, dialog, input, label, sheet, switch). A Base UI trigger takes a \`render\` prop, not \`asChild\`. Write any other shadcn/ui piece as a file yourself.
- \`components/page-header.tsx\`, \`components/empty-state.tsx\`, \`components/loading-screen.tsx\`: use them for headers, empty lists and loading.
- Icons: \`lucide-react\`.

## Data

The app has no database. A user's own data: \`useUserSettings\` from \`lib/iblai/metadata.ts\`; data shared by the whole platform: \`useOrgSettings\` (a public read, so never a secret). Never localStorage.

## Text

Every string a person sees goes through next-intl: \`const t = useTranslations("Area")\` in the component, and the key in all four of \`messages/en.json\`, \`es.json\`, \`fr.json\` and \`zh.json\`, translated. A key missing from one breaks that language.

## The SDK

- \`@iblai/iblai-js/web-containers/next\`: \`Chat\`, \`AgentSearch\`, \`Account\`, \`Profile\`, \`UserProfileDropdown\`, \`NotificationDropdown\`.
- \`@iblai/iblai-js/web-utils\`: \`useUsername\`, \`useUserTenants\` and the providers already mounted in \`providers/iblai-providers.tsx\`.
- Leave \`providers/\`, \`store/\`, \`middleware.ts\` and \`lib/iblai/\` alone unless a page must be public.

## Look

Primary blue \`#0058cc\`, Open Sans, white cards with a thin grey border on a \`#fafbfc\` page, no dark mode. A client component starts with "use client".`;

/** "Fix it" on a version whose build failed (BUILD-09). */
export function fixRequest(version: number, reason: string, logTail: string): string {
  const lines = logTail.trim() ? `\n\nThe build's last lines:\n\n${logTail.trim()}` : "";
  return `Version ${version} did not build on hosting: ${reason}${lines}\n\nFix the cause in the app's files, then hand the app over again.`;
}

/** "Continue" after Base stopped a request at the time limit (BUILD-18). */
export const CONTINUE_REQUEST =
  "Base stopped your last request at its time limit. Carry on from where you were: finish the change, then hand the app over.";
