# Research: Apps Start From ibl.ai’s Base Skills, Not a Starter Base Ships

The DM source below is read at `iblai-dm-pro@72150dbdc` (`origin/v2`, 2026-12-05). `M/` stands for `web/ibl-ai-apps/ibl-ai-mentor-app/ibl_ai_mentor/`.

## R1 · Can a private skill carry the starter to the agent's machine? (spec: Waiting on the Platform)

- **Fact: a skill can hold text files.** `AgentSkillResource` has a `skill`, a `file_type` (`script`, `reference` or `asset`), a `filename` and a text `content` (`M/models/agent_config.py:206-238`).
  - The route is `POST /api/ai-mentor/orgs/{org}/agent-skill-resources/` (`M/urls/mentor_urls.py:170-181`, `M/views/agent_config_views.py:90-125`).
  - A script or reference needs text content. An asset needs a file upload (`M/serializers/agent_config_serializers.py:158-215`).
- **Fact: the agent sees a skill's text files and never its binary ones.** The loader renders `/skills/<slug>/SKILL.md` and every script or reference under `/skills/<slug>/<filename>`. A filename may hold `/` but never `..`. Assets are skipped: "Skipping binary asset … (text-only v1)" (`M/services/agent_skills_loader.py:80-132`).
- **Fact: skill files never reach the machine's disk.**
  - With a machine, the agent's file tools are a `CompositeBackend` (`M/langchain/graph_agent.py:1304-1318`, `M/langchain/vm_backend.py:1-25`):
    - `/skills/` routes to graph state;
    - everything else goes to the machine's `/workspace`.
  - The system prompt tells the agent so: "Skills under `/skills/` are read-only reference material: read them with read_file; they are not present on the VM's disk" (`M/langchain/graph_agent.py:120-131`).
  - `execute` therefore cannot unpack or copy them.
  - The only files the DM copies into a fresh machine are the session's chat uploads (`M/services/sandbox/manager.py:238-239,603-640`). That is the channel `base-starter.zip.b64.txt` uses today (spec 001 R-B8).
- **Consequence:** with the starter in the skill, the agent puts it on disk the only way left: it reads each file with `read_file` and writes it back with `write_file`. The model itself carries every byte.
  - Files written with `write_file` are kept for later requests (≤ 512,000 bytes each, ≤ 8 MiB a session; spec 001 R-B3), so this is a one-time step on a project's first request.
  - It costs the model about 164 KB of source in and out (tens of thousands of output tokens and minutes of machine time, on the platform's credits).
  - It cannot carry the images (`public/images/iblai-logo.png`, `app/favicon.ico`).
  - It cannot safely carry the 453 KB `pnpm-lock.yaml`: a single mistyped integrity hash fails hosting's install.
- **Status:** answered **no** for the purpose: the skill can carry the starter, but the agent would have to retype it onto the disk, and a lockfile cannot be retyped safely. The user dropped the starter instead (spec Clarifications).

## R2 · Can the agent's machine fetch `iblai/base`? (probes, 2026-12-05)

- **Method:** `/tmp/base-007/probe-egress.mjs` and `probe-custom.mjs`, variants of `scripts/probe-machine.mjs`. Each creates an `E2E Base probe` agent on the test platform, runs one command through `execute` and deletes the agent (and its host list) afterwards. Every run printed "agent: deleted".
- **`public`:** works.
  - `git version 2.39.5` is on the machine.
  - `git clone --depth 1 --filter=blob:none --sparse https://github.com/iblai/base` followed by `git sparse-checkout set skills/start/iblai-vibe-ops-init/assets/vibe-starter` took 1 s, 2.5 MB on disk.
  - The whole repo archive from `codeload.github.com` (58,086,616 bytes) took 3.6 s.
- **`custom`:** refused for the test platform.
  - The host-list route (`POST /dm/api/ai-account/orgs/{org}/virtual-machine-network-policy/`, `M/views/account_views.py:2569-2700`) wants `host:port` entries: `github.com` alone is a 400, and `github.com:443` is accepted.
  - With the agent bound to the list, the machine never started: "the virtual machine is currently unavailable (egress profile 'custom' not permitted for tenant)".
  - The profile has to be granted on ibl.ai's sandbox control plane (`M/models/core.py:3440-3452`, help text "The tenant must be granted the matching profile").
- **`registries`:** a machine runs, but `github.com:443` is unreachable ("Failed to connect to github.com port 443").
- **Decision (user, 2026-12-05):** Base's agent runs with `public`. The move to a GitHub-only list waits on ibl.ai (spec: Waiting on the Platform).
- **Trap:** a refused profile still ends the turn with an `execute` tool call whose result is the error text. The machine check must look for its own nonce in the command's output, never for a finished tool call (the probe's `machine: yes` on the refused run was wrong for exactly this reason).

## R3 · What the agent fetches, and where it lives on the machine

- **Decision:** at the start of every request, before anything else:

  ```
  git clone --depth 1 --filter=blob:none --sparse https://github.com/iblai/base /workspace/.cache/base
  git -C /workspace/.cache/base sparse-checkout set --no-cone '/skills/*/*/SKILL.md' '/skills/*/*/references/' '/skills/start/iblai-vibe-ops-init/assets/vibe-starter/'
  ```

  This fetches every skill's instructions (166 `SKILL.md`, 2.15 MB), their references and the starter, without the media that makes up most of the repository's 73 MB (`skills/agents` alone is 29 MB).
- **Rationale:**
  - `/workspace/.cache` is never kept between requests (spec 001 R-B11), so the clone does not count against the session's 8 MiB, and its files are not among the 20 a command keeps.
  - `--filter=blob:none` with a sparse checkout downloads only the blobs it checks out.
- **The old restore step** set kept files aside by renaming `/workspace/app` to `/workspace/.cache`. The clone now lives there, so the files are set aside in `/workspace/.cache/kept` instead. Superseded by R8: the machine refuses that move.
- **Alternatives:** the codeload archive needs no git but downloads all 58 MB every request. A full clone is slower and larger. Pinning a tag is not possible yet: `iblai/base` publishes releases, but Base has no way to choose one, and the user asked for the skills as they are. So the clone takes `main`.

## R4 · The base starter against Base's own (what the prompts must adapt)

- **Fact:** Base's `starter/` is a copy of `vibe-starter` and has drifted from it. Compared with `iblai/base@83fa7a0c`:
  - The base starter has these and Base's has not: `app/api/admin/agents`, `app/api/admin/user-metadata`, `app/api/html-preview`, `lib/iblai/platform.ts`, `lib/iblai/html-preview-frame.ts`, `lib/iblai/use-agent-chat-permissions.ts`, `__tests__/`, `e2e/`, `vitest.config.ts`, and editor and agent folders (`.claude/`, `.codex/`, `.cursor/`, `.mcp.json`, `opencode.json`, `AGENTS.md`, `CLAUDE.md`, `README.md`, `iblai.env.example`).
  - 15 shared files differ, among them `components/setup/setup-screen.tsx`, `lib/iblai/admin-client.ts`, `lib/iblai/config.ts`, `providers/iblai-providers.tsx`, `package.json` and `pnpm-lock.yaml`.
- **Fact:** two of the base starter's server routes need a platform token (`IBLAI_API_KEY` through `lib/iblai/platform.ts`), and the `/setup` screen calls them:
  - `app/api/admin/agents` lists agents (`GET /dm/api/search/orgs/{org}/users/{user}/mentors/`) and creates one (`POST /dm/api/ai-mentor/orgs/{org}/users/{user}/mentor-with-settings/`);
  - `app/api/admin/user-metadata` reads and patches `/dm/api/core/users/platform-metadata/`.

  `app/api/html-preview` needs no token.
- **Decision:** the prompts tell the agent to:
  - delete `app/api/admin/` and `lib/iblai/platform.ts`;
  - make `lib/iblai/admin-client.ts` call those same platform routes directly, with the signed-in admin's `dm_token`, as Base's own copy does;
  - drop `__tests__/`, `e2e/`, `vitest.config.ts` and the editor and agent folders, which hosting never uses;
  - write `.env.production` with `NEXT_PUBLIC_MAIN_TENANT_KEY=<platform>` and nothing secret.

  These edits are kept with `write_file`/`edit_file`, so they are made once per project.
- **Rationale:** this keeps constitution III (Base and its agent hold no token) and makes no change to `iblai/base`.
- **Risk:** the starter can change upstream under a project. Files a project changed are never overwritten (FR-004), and a failed build goes through "Fix it" (spec 001 BUILD-09).

## R5 · Setup: network, check and version

- **Decision:**
  - `agentSettings` sends `virtual_machine_egress: "public"`.
  - The machine check asks the agent to run the R3 clone and print a nonce together with the count of `SKILL.md` files. It passes only when the command's result holds the nonce and a count above zero.
  - Any builder-version change now re-runs the check, because the network and the instructions changed together. Today it runs only when `machineCheckedAt` is missing.
- **Failure:** a check that ran with no nonce in the output, or with no skills fetched, becomes a new named problem, "the builder cannot reach ibl.ai's skills on this platform". It joins `MachineUnavailable` in `useErrorText`.

## R6 · What Base stops carrying

- **Decision:** remove:
  - `starter/` and `public/base-starter.zip`;
  - `scripts/pack-starter.mjs` and its `predev`/`prebuild` hooks;
  - `lib/base/upload.ts` and the starter upload in `components/project/chat-pane.tsx`;
  - `STARTER_UPLOAD` and the RESTORE script's upload path in `lib/base/prompts.ts`;
  - the `Project.starter.*` strings;
  - the old starter map in `SKILL_TEXT`.

  Base's skill keeps only Base's own rules: the token-free adaptation (R4), text, look and hosting. The hand-over and the platform pin are steps of the system prompt, which is per platform. The `iblai-vibe-*` skills describe the app.
- **Check first:** `rg -n 'starter' -g '!specs/**'` lists every reference, and the build, unit tests and e2e must pass without them.

## R7 · Projects started with the upload

- **Fact:** their kept files are in `/workspace/app`, and their history holds the upload note. The new instructions never read the upload.
- **Decision:** the new restore lays the base starter under kept files exactly as the old one did, so their earlier changes stay (SEED-11). The base starter's newer files come in under them. A file the base starter adds that clashes with a kept one is never written, because kept files win.
- **Refined by R9:** a kept file identical to a starter file laid out before gives way to the starter fetched now. A project started with the upload has no record of its starters, so all its kept files still win.

## R8 · A project's second request: kept files and the hand-over come back owned by root (live, 2026-12-07)

- **Facts:**
  - From a project's second request, `/workspace/app` and everything kept under it are owned by root (`755 0 /workspace/app`), as spec 001 R-B11 found. `/workspace` is sticky, and the agent's commands run as uid 1000.
  - Moving a folder into another folder rewrites its `..`, which needs write permission on the folder itself. R3's `os.rename("/workspace/app", "/workspace/.cache/kept")` fails with `PermissionError: [Errno 13] Permission denied: '/workspace/app' -> '/workspace/.cache/kept'` (SEED-11). The agent then could change nothing ("the app files are read-only in this session"), and no version came. A rename within `/workspace` is allowed, as R-B11's `/workspace/app` → `/workspace/.cache` showed.
  - After each command, the platform keeps every new or changed file under `/workspace` (at most 20 a command, each up to 512,000 bytes). It skips paths inside a `.venv`, `venv`, `node_modules`, `__pycache__`, `.git`, `.cache` or `site-packages` folder (iblai-dm-pro@6f83450c0 `services/sandbox/manager.py`, `_SYNC_EXCLUDED_DIRS` and `_async_files_back`). R3's hand-over zip `/workspace/.base/out/app.zip` (290 KB for a CRM) is therefore kept, comes back owned by root, and blocks the next hand-over. Spec 001's instructions deleted the zip after sharing it.
  - The agent's file tools reach only `/workspace` (`langchain/vm_backend.py`: "only files under /workspace are available"), so neither can move to `/tmp`.
- **Decision:**
  - The lay-out renames a root-owned `/workspace/app` in place to `/workspace/node_modules`. The rename stays inside `/workspace`, so the machine allows it, and the platform never keeps `node_modules`, so the folder is gone next request. `.cache` keeps the clone (R3).
  - The hand-over zip goes to `/workspace/.cache/out/app.zip`, which is never kept. Base reads a version from a share of either path, so older transcripts still count. Since spec 001 T084, under a new name each request (`app-<UTC time>.zip`): one name made every version of a project one artifact, whose bytes each share replaced.
- **Alternatives:** keeping R-B11's name `/workspace/.cache` for the old app would move the clone out of `.cache`, changing R3's probed paths and the machine check. Deleting the zip after sharing relies on the agent remembering it in every request.

## R9 · Starter files a project never changed (2026-12-08)

- **Facts:**
  - After each command, the platform keeps the first 20 new or changed files, in the order the machine lists them. It tells a change by size and modification time (iblai-dm-pro@6f83450c0 `services/sandbox/manager.py`: `_aread_manifest` keys each path to `(size, modified)`, and `_async_files_back` cuts `changed` at `IBL_SANDBOX_SYNC_MAX_FILES`).
  - The lay-out writes every file of `/workspace/app` anew, so each request's lay-out keeps about 20 starter copies. The list is in path order: run 3's lay-out reported `app/.env.example, app/.gitignore, app/.oxlintrc.json, app/app/(app)/account/page.tsx, …`.
  - From the next request on, those copies are kept files, and under R7 they win over a newer starter. A project then mixes an older starter's files with newer neighbours. The vibe-starter changes far more often than Base's own starter did.
  - The platform turns every brace in a system prompt into a parenthesis (iblai-dm-pro@6f83450c0 `ibl_ai_mentor/utils/utils.py`: `replace_braces`, applied at line 649 because the prompt is parsed as a template). Run 15's first lay-out with a dict comprehension failed: `seen = (k: v for …)` / `SyntaxError: invalid syntax`. The agent repaired it on its second try. A SyntaxError stops Python before any line runs, so nothing changed.
- **Decision:**
  - The lay-out records, by path, a hash (SHA-256, first 16 hex digits) of every starter file it lays out, in `/workspace/app/.base/starter.json`. Each request adds to the record and drops nothing.
  - A kept file whose hash is recorded for its path is an unchanged copy, so the starter fetched now supersedes it. If that starter no longer has the path, the copy goes, as it would for any file the platform did not keep. Every other kept file wins, as in R7.
  - A project with no record (started before) keeps every kept file.
  - The record sorts before the starter's own files (`.base/` before `.env.example`), so it is among the 20 that the lay-out's command keeps.
  - Reading the record and hashing the kept files happen before the rename. An unreadable record counts as none. A failure after the rename moves the app back before the command ends. After every command, failed or not, the platform drops each kept path that is missing from `/workspace` (`_async_files_back`: `changes = {path: None for path in baseline if path not in manifest}`). A lay-out that stopped between the rename and the copy-back would therefore lose the project's files.
  - The system prompt no longer says that only `write_file`/`edit_file` files are kept. It says that what a command writes may not be.
  - The prompt's scripts hold no brace: `dict(...)` instead of `{}`. A unit test fails on any brace in the system prompt.
- **Alternatives:**
  - Base could name the agent's own files, which `readTurn` already lists, in each request. They would then show in the builder's chat.
  - Keeping only the last starter's hash fails when a copy was kept from a request whose record was not: that copy would win again.
  - Git history of the starter would need the clone unshallowed every request.
