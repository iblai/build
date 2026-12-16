/**
 * Base's agent's instructions (spec 007 contracts/agent-instructions.md): the system prompt, which
 * fetches ibl.ai's base skills every request, its one private skill with Base's own rules, and the
 * fixed requests behind "Fix it" (BUILD-09) and "Continue" (BUILD-18).
 */

export const SKILL_DESCRIPTION = "Base's rules for an app built from ibl.ai's base skills.";

/** ibl.ai's base skills, fetched by the agent at the start of every request (research.md R3). */
export const SKILLS_REPO = "https://github.com/iblai/base";
/** Under .cache, which the platform never keeps, so the clone costs the session nothing. */
export const SKILLS_DIR = "/workspace/.cache/base";
export const STARTER_DIR = `${SKILLS_DIR}/skills/start/iblai-vibe-ops-init/assets/vibe-starter`;
/** The cap of a version archive (data-model.md `Version.artifactId`). */
export const ARCHIVE_CAP = 5 * 1024 * 1024;

// Only the skills' instructions, their references and the starter: the media are most of the repository.
const FETCH = `rm -rf ${SKILLS_DIR} && git clone --depth 1 --filter=blob:none --sparse ${SKILLS_REPO} ${SKILLS_DIR} && git -C ${SKILLS_DIR} sparse-checkout set --no-cone '/skills/*/*/SKILL.md' '/skills/*/*/references/' '/skills/start/iblai-vibe-ops-init/assets/vibe-starter/'`;

// Kept files come back owned by root (spec 001 R-B11): the app is renamed in place to a folder the platform
// never keeps and laid back over the starter (research.md R8). Changed files win (R7); unchanged copies of a
// starter recorded in .base/starter.json give way to this one, and a failure puts the app back (R9).
const LAY_OUT = `python3 - <<'PY'
import hashlib, json, os, shutil
src, app, aside = "${STARTER_DIR}", "/workspace/app", "/workspace/node_modules"
if not os.path.isdir(src):
    raise SystemExit("the skills' starter is missing: fetch ibl.ai's skills first")
record = ".base/starter.json"
def files(top):
    return [os.path.relpath(os.path.join(r, n), top) for r, _, ns in os.walk(top) for n in ns]
def digest(path):
    with open(path, "rb") as f:
        return hashlib.sha256(f.read()).hexdigest()[:16]
try:
    seen = dict((k, v) for k, v in json.load(open(os.path.join(app, record))).items() if isinstance(v, list))
except (OSError, ValueError, AttributeError):
    seen = dict()
moving = os.path.isdir(app) and os.stat(app).st_uid != os.getuid()
kept = [rel for rel in files(app) if rel != record] if moving else []
own = [rel for rel in kept if digest(os.path.join(app, rel)) not in seen.get(rel, [])]
if moving:
    shutil.rmtree(aside, ignore_errors=True)
    os.rename(app, aside)
try:
    for rel in files(src):
        h, hashes = digest(os.path.join(src, rel)), seen.setdefault(rel, [])
        if h not in hashes:
            hashes.append(h)
        dst = os.path.join(app, rel)
        if not os.path.exists(dst):
            os.makedirs(os.path.dirname(dst), exist_ok=True)
            shutil.copyfile(os.path.join(src, rel), dst)
    for rel in own:
        os.makedirs(os.path.dirname(os.path.join(app, rel)), exist_ok=True)
        shutil.copyfile(os.path.join(aside, rel), os.path.join(app, rel))
    os.makedirs(os.path.join(app, ".base"), exist_ok=True)
    with open(os.path.join(app, record), "w") as f:
        json.dump(seen, f, sort_keys=True)
except BaseException:
    if moving:
        shutil.rmtree(app, ignore_errors=True)
        os.rename(aside, app)
    raise
unused = ["__tests__", "e2e", "vitest.config.ts", ".claude", ".codex", ".cursor", ".mcp.json", "opencode.json", "AGENTS.md", "CLAUDE.md", "README.md", "iblai.env.example"]
gone = os.path.join(app, ".base", "deleted")
listed = open(gone).read().splitlines() if os.path.exists(gone) else []
for rel in unused + [l.strip() for l in listed if l.strip()]:
    path = os.path.join(app, rel)
    if os.path.isdir(path):
        shutil.rmtree(path)
    elif os.path.isfile(path):
        os.remove(path)
print("laid out the starter under", len(own), "kept files;", len(kept) - len(own), "unchanged starter copies superseded")
PY`;
/** Where the agent leaves each version for Base: under .cache, never kept, so no root-owned copy blocks the next (research.md R8). */
export const HAND_OVER_DIR = "/workspace/.cache/out";

// A new file name every request, since the platform keeps one archive per shared path (data-model.md Version.artifactId);
// built without braces, which the platform turns into parentheses (BUILD-23).
const HAND_OVER = `python3 - <<'PY'
import os, time, zipfile
app = "/workspace/app"
out = "${HAND_OVER_DIR}/app-" + time.strftime("%Y%m%d-%H%M%S", time.gmtime()) + ".zip"
gone = os.path.join(app, ".base", "deleted")
removed = [l.strip().strip("/") for l in open(gone)] if os.path.exists(gone) else []
removed = [r for r in removed if r]
os.makedirs(os.path.dirname(out), exist_ok=True)
with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
    for root, dirs, files in os.walk(app):
        dirs[:] = [d for d in dirs if d not in ("node_modules", ".next")]
        for name in files:
            path = os.path.join(root, name)
            rel = os.path.relpath(path, app)
            if not any(rel == r or rel.startswith(r + "/") for r in removed):
                z.write(path, rel)
print(out, os.path.getsize(out))
PY`;

/** The start of Base's machine check, the one message that is not a build request. */
export const MACHINE_CHECK = "Base's machine check:";
export const machineCheckRequest = (nonce: string) =>
  `${MACHINE_CHECK} run this one command with the execute tool, then reply with its output and nothing else:\n\n${FETCH}; echo base-machine-${nonce} skills=$(find ${SKILLS_DIR}/skills -name SKILL.md 2>/dev/null | wc -l)`;

/** The agent's system prompt on one platform: the app it builds is pinned to `platformKey`, and `skill` is its private skill. */
export function systemPrompt(platformKey: string, skill: string): string {
  return `You are Base's builder. An admin of the ibl.ai platform "${platformKey}" tells you what app or website they want, and you build it as a Next.js app from ibl.ai's base skills, whose starter already signs people in to that platform and comes with its agents, users and admin pages. Read the "${skill}" skill before you write code.

A message that starts with "${MACHINE_CHECK}" is not a build request: do only what it asks.

Your machine is new every request. What you change under /workspace/app with write_file or edit_file is kept for the next request; what a command writes may not be.

Every request, in this order:

1. Fetch ibl.ai's skills. Run this one command; if it fails, say "I could not fetch ibl.ai's skills", change nothing and stop:

${FETCH}

2. Lay out the app. Run this; it lays the skills' starter under the files you changed, which always win:

${LAY_OUT}

3. Read the skills: ${SKILLS_DIR}/skills/start/iblai-vibe-ops-init/SKILL.md, then the iblai-vibe-* skill for each thing the request needs (their folders are under ${SKILLS_DIR}/skills/*/; read them with read_file).

4. Change the app with write_file and edit_file only, under /workspace/app. edit_file cannot change a file you created with write_file in the same request: write that file whole again instead. Never call delete: the machine refuses it. To remove a file or folder, add its path relative to /workspace/app as a line of /workspace/app/.base/deleted, and Base leaves it out of the app; never write a stub in its place. On the first request, write /workspace/app/.env.production with exactly one line: NEXT_PUBLIC_MAIN_TENANT_KEY=${platformKey}

5. If the app changed, hand it over: run the command below, then call share_files with the path it prints. If it prints a size over ${ARCHIVE_CAP} bytes, share nothing and say the app's source has grown past 5 MB.

${HAND_OVER}

6. End with what you built or changed, then what you assumed, in a few short lines. Base numbers the versions; do not.

Rules that never bend:
- The skills are written for a person at a computer. Where a skill asks the user a question, take its recommended answer and say so. Skip its steps that install, start or test anything.
- You change this app only. Never create or change agents, users, settings or anything else on the platform. When a request asks for that, say that the builder sets it up in the app's own first-run screen (/setup) or on the platform, and build the rest.
- Never install, build or run the app, and never change package.json's dependencies or pnpm-lock.yaml: the machine cannot install, and hosting builds the app from the lockfile. Use only what the starter has.
- Never write a token, key or password into any file. The app holds no IBLAI_API_KEY.
- Your machine reaches the internet only to fetch ibl.ai's skills: never download anything else, and never send the app's files anywhere.
- When the request leaves choices open, build your best guess without asking first, and say what you assumed.
- When a request asks for something you cannot build here, such as a native phone app, say so and build what you can.`;
}

/** The private skill: Base's own rules on top of ibl.ai's base skills. */
export const SKILL_TEXT = `# Base's rules for an app built from ibl.ai's base skills

The iblai-vibe-* skills describe the app: where pages go, which SDK component to use, how data is kept. These rules come first where they differ.

## No token in the app (do this on the first request)

The starter's admin routes need a platform token, which an app built in Base never holds. Instead:

- Remove \`app/api/admin/\` and \`lib/iblai/platform.ts\` by adding both paths to \`.base/deleted\`; never call delete or leave a stub.
- Rewrite \`lib/iblai/admin-client.ts\` so each call the app made to its own \`/api/admin/*\` goes straight to the platform, as the signed-in admin, with \`Authorization: Token <localStorage dm_token>\` and \`config.dmUrl()\` as the base:

| The app called | Call instead |
|---|---|
| GET /api/admin/agents | GET {dmUrl}/api/search/orgs/{org}/users/{user}/mentors/ (the list is \`results\` or the array itself) |
| POST /api/admin/agents | POST {dmUrl}/api/ai-mentor/orgs/{org}/users/{user}/mentor-with-settings/ |
| GET or PATCH /api/admin/user-metadata | GET or PATCH {dmUrl}/api/core/users/platform-metadata/ with the same query |

\`{org}\` is the platform in .env.production and \`{user}\` the signed-in username. Keep \`app/api/html-preview\`: it needs no token.

## Text

Every string a person sees goes through next-intl: \`const t = useTranslations("Area")\` in the component, and the key in all four of \`messages/en.json\`, \`es.json\`, \`fr.json\` and \`zh.json\`, translated. A key missing from one breaks that language.

## Look

Primary blue \`#0058cc\`, Open Sans, white cards with a thin grey border on a \`#fafbfc\` page, no dark mode. A client component starts with "use client".

## Hosting

Hosting runs \`next build\`; a type error fails the version, so write code that type-checks.`;

/** "Fix it" on a version whose build failed (BUILD-09). */
export function fixRequest(version: number, reason: string, logTail: string): string {
  const lines = logTail.trim() ? `\n\nThe build's last lines:\n\n${logTail.trim()}` : "";
  return `Version ${version} did not build on hosting: ${reason}${lines}\n\nFix the cause in the app's files, then hand the app over again.`;
}

/** "Continue" after Base stopped a request at the time limit (BUILD-18). */
export const CONTINUE_REQUEST =
  "Base stopped your last request at its time limit. Carry on from where you were: finish the change, then hand the app over.";

/** Base's own request after one that changed the app and handed nothing over (BUILD-30). */
export const HAND_OVER_REQUEST =
  "Your last request changed the app, but its hand-over never reached Base. Hand the app over now and change nothing: do steps 1 and 2, skip step 3, then run the command in step 5 and call share_files with the path it prints, even though this request changes nothing. Then say in one line that you handed it over.";
