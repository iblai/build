# Contract: Base's agent, one request at a time

What Base's agent on a platform must do in every request, and what Base relies on. The agent
gets this as its system prompt and one private skill (R-B2); it has a machine with no network and
no credential (R-B1), so the platform, not this text, keeps it to the app (FR-029).

## What Base sends

- **The first request** of a project: the builder's description, sent from the chat's own
  message box with the starter attached as one text upload, `base-starter.zip.b64.txt` (the zip in
  base64, research.md R-B8; the SDK sends a file only from there). The platform key the app is
  pinned to is in the system prompt, written when Base sets the agent up.
- **Every later request**: the builder's message, unchanged. "Fix it" (BUILD-09) sends a fixed
  request naming the failed version with the platform's reason and the build's last lines. "Continue" (BUILD-18)
  sends a fixed request asking the agent to carry on from the last ready version.

## What the agent does

1. **Restore**: find the starter at the path the "Files the user uploaded" note lists (the
   platform renames it with an id prefix, `<id>_base-starter.zip.b64.txt`), and run Base's
   `python3` restore on it: set a root-owned `/workspace/app` (kept files, R-B11) aside as
   `/workspace/.cache`, unzip the starter into `/workspace/app`, copy the kept files over it,
   then delete the paths listed in `/workspace/app/.base/deleted`. The machine image promises
   `python3`, not `zip`, `unzip` or `base64` (DM `CHANGELOG.md:1860`).
2. **Change the app only with `write_file` and `edit_file`**: those are kept for the next request
   and named in the chat; a file created with `write_file` is written whole again rather than
   edited in the same request (R-B11); a deletion is recorded in `.base/deleted`. The first request also writes
   `.env.production` with the public values only (`NEXT_PUBLIC_MAIN_TENANT_KEY=<platform key>`);
   no secret is ever written.
3. **Never install, build or run the app**: the machine cannot (R-B3); the version's build on
   hosting is the check.
4. **Build its best guess** from a thin description, without asking first (FR-031); an app's
   agent and settings are left to the built app's own first-run screen (FR-029).
5. **Hand over the version** with Base's `python3` hand-over: it zips `/workspace/app` without
   `node_modules` and `.next` into `/workspace/.cache/out/app-<UTC time>.zip` (a new path each
   time, because re-sharing a path replaces its bytes: BUILD-26; the name is built without braces,
   BUILD-23); the command prints the path, and the agent `share_files` that path.
6. **End with** what it built and what it assumed, and nothing else Base parses. Base numbers
   the versions itself, so a request stopped after its hand-over leaves no gap.

The one message that is not a request is Base's machine check (BUILD-05), which starts with
"Base's machine check:" and asks for one command and its output.

When a request asks for a change to the platform itself, or for something it cannot build, the
agent says so and builds what it can (spec edge cases).

## What Base relies on, and what it does when that fails

| Base reads | From | Missing or wrong |
|---|---|---|
| The request finished | the chat stream's end; after an error, the session's saved reply | stopped, failed or refused: no version (BUILD-08, BUILD-10); an error after a saved reply with an archive: the version (BUILD-20) |
| Files changed | the request's `write_file`/`edit_file` arguments; "and other files" from an `execute` result | none listed: the version shows no file list |
| The archive | the request's `share_files` of `.cache/out/app-<time>.zip` (older requests: `.base/out/*.zip`), ≤ 5 MiB, unless a version already holds it (BUILD-27) | no archive: "the agent could not build this time", with a retry; over 5 MiB: the version fails with that reason |
| The summary | the agent's last message | Base shows the message as written |
| A working machine | the setup probe's command result (R-B0) | Base says building is not available on that platform |
