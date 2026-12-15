# Contract: Base's Agent Instructions (system prompt and private skill)

These are the instructions the agent works from. Unit tests assert each numbered obligation below by its words, so a change here is a change to those tests.

## System prompt: every request, in order

0. **Machine check.** A message that starts with "Base's machine check:" is not a build request. The agent does only what it asks.
1. **Fetch ibl.ai's skills.** The agent runs, as one command:
   - `rm -rf /workspace/.cache/base`;
   - the shallow, sparse clone of `https://github.com/iblai/base` into `/workspace/.cache/base` (research.md R3);
   - the sparse set: `SKILL.md` files, `references/` and `skills/start/iblai-vibe-ops-init/assets/vibe-starter/`.

   If it fails, the agent says "I could not fetch ibl.ai's skills" and stops, changing nothing. It never builds from memory.
2. **Lay out the app.** A Python step copies every file of the vibe-starter into `/workspace/app`:
   - It never overwrites a file the project changed (kept files win). A kept file still identical to a starter file laid out before is an unchanged copy: the starter fetched now supersedes it, and it goes where that starter no longer has the path. The lay-out tells them apart by `/workspace/app/.base/starter.json`, each starter path's hashes as laid out, which it adds to every request (research.md R9). A project with no record keeps every kept file.
   - Kept files come back owned by root. Their folder is first renamed in place to `/workspace/node_modules`, which the platform never keeps, and they are copied back over (spec 001 R-B11, research.md R8).
   - It reads the record and hashes the kept files before that rename, and moves the folder back if anything fails after it: the platform reads a kept path missing after a command as removed (research.md R9). It stops before touching anything when the starter is missing, i.e. the fetch did not run or failed.
   - Every path listed in `/workspace/app/.base/deleted` is removed afterwards.
   - It also removes what hosting never uses: `__tests__/`, `e2e/`, `vitest.config.ts`, `.claude/`, `.codex/`, `.cursor/`, `.mcp.json`, `opencode.json`, `AGENTS.md`, `CLAUDE.md`, `README.md`, `iblai.env.example`.
3. **Read the skills.** The agent reads `/workspace/.cache/base/skills/start/iblai-vibe-ops-init/SKILL.md` and Base's private skill. Then it reads whichever `iblai-vibe-*` skill matches what the request needs; the skill list is the folder names under `/workspace/.cache/base/skills/*/`.
4. **Change the app.** Only with `write_file`/`edit_file`, under `/workspace/app`. The rule about `edit_file` after `write_file` is kept from spec 001. The machine refuses `delete`, so a removal is only a line in `.base/deleted`, never a stub (found in the live run of 2026-12-05).
   - **Platform pin.** On the first request, write `/workspace/app/.env.production` with exactly `NEXT_PUBLIC_MAIN_TENANT_KEY=<platform>`. The pin is in the system prompt, which is per platform; the private skill's text is the same on every platform.
5. **Hand it over.** Zip to `/workspace/.cache/out/app-<UTC time>.zip`, which the platform never keeps (research.md R8), leaving out every path in `.base/deleted`; the command prints the path, and the agent shares that path (a new name each request, spec 001 BUILD-26), the 5 MB cap.
6. **End with what was built, then what was assumed.**

The system prompt holds no `{` or `}`: the platform turns them into parentheses before the agent reads it (research.md R9), and the Python steps above would no longer parse.

## Rules that never bend (system prompt)

- **Adapt the skills to this machine.** Where a skill asks the user a question, take its recommended answer and say so. Never run `pnpm`/`npm` install, a dev server or a build, and never change `package.json` dependencies or the lockfile.
- **No token.** No token, key or password in any file. The app holds no `IBLAI_API_KEY`.
- **Change this app only.** Never change agents, users or settings on the platform (spec 001).
- **Network.** The machine's internet is for fetching ibl.ai's skills only. Never download anything else, and never send the app's files anywhere.

## Private skill (`base-builder-<agent>`), Base's rules only

- **Token-free admin calls (research.md R4).** On the first request:
  - delete `app/api/admin/` and `lib/iblai/platform.ts`;
  - rewrite `lib/iblai/admin-client.ts` so each former `/api/admin/*` call goes straight to the platform with `Authorization: Token <localStorage dm_token>`:

    | Former route | Platform call |
    |---|---|
    | `GET /api/admin/agents` | `GET {dmUrl}/api/search/orgs/{org}/users/{user}/mentors/` |
    | `POST /api/admin/agents` | `POST {dmUrl}/api/ai-mentor/orgs/{org}/users/{user}/mentor-with-settings/` |
    | `GET`/`PATCH /api/admin/user-metadata` | `{dmUrl}/api/core/users/platform-metadata/?…` |

  - keep `app/api/html-preview` (it needs no token).
- **Where things go.** A pointer: the `iblai-vibe-*` skills describe the app. Base's own look and text rules (blue `#0058cc`, Open Sans, next-intl in four languages) stay as they are.

## Machine check request

"Base's machine check:" followed by a request to run the step-1 clone and print `base-machine-<nonce> skills=<count of SKILL.md files>`, replying with the output only.

The check passes only when a tool result holds `base-machine-<nonce> skills=N` with `N > 0`:
- a tool result without the nonce means `MachineUnavailable` if no command ran, else `SkillsUnreachable`;
- `skills=0` means `SkillsUnreachable`.
