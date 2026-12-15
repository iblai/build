# Data Model: Describe, Build, Publish

Base keeps nothing of its own (constitution I, IX): every record below lives on the platform, in
the store [research.md](./research.md) chose for it. "Owner" is the admin who started the
project; only the owner writes a project's records (R-D4: the platform keeps no write
preconditions, so one writer per record).

## PlatformSetup (Base on a platform)

Organization metadata, under `apps.base` (a public read: nothing confidential goes here).

| Field | Type | Rule |
|---|---|---|
| `builderAgentId` | agent UUID | written as soon as the agent exists, before its settings |
| `machineCheckedAt` | ISO time | set when the setup probe saw a real command result (R-B0) |
| `builderVersion` | 16 hex | digest of the agent's settings and skill; another value re-sends both (R-B12) |

## Project

Two parts, written by the owner in one sequence; a failure between them leaves a half-made
project that Base shows as such, never hides.

**Index**: a platform Project (R-D1), shared, listing the builder agent.

| Field | Source | Rule |
|---|---|---|
| `id` | platform | Base's project id |
| `name` | from the description | ≤ 255 characters; unique per owner and platform (a clash gets ` 2`, ` 3`…) |
| `description` | the first request | stored as typed |
| `shared` | `true` | so every admin of the platform lists it |
| `mentors` | `[builderAgentId]` | the list keeps only rows that include it |
| `owner_username`, `created_at`, `updated_at` | platform | the list sorts on `updated_at`, which Base moves when a request starts (an empty `PATCH` by the owner) |

**Detail**: the owner's per-user platform metadata, key `base:project:<id>`.

| Field | Type | Rule |
|---|---|---|
| `sessionId` | session id | one chat session per project, created with it |
| `slug` | string | `^[a-z0-9](?:[a-z0-9-]{0,53}[a-z0-9])?$`, so `<slug>-preview` stays ≤ 64; ends in `-<id>`, because hosting names a project per owner |
| `preview` | `{hostingPk, subdomain, siteUrl}` | `subdomain` generated, retried on 409 (global across platforms) |
| `published` | `{hostingPk, subdomain, siteUrl, version, at}` or `null` | `subdomain` chosen by the owner |
| `latestVersion` | integer | the newest version, ready or not |
| `latestReadyVersion` | integer or `null` | what the preview shows |
| `request` | `{startedAt, endedAt, outcome, beatAt}` | written when a request starts and ends; the tab running it sets `beatAt` every 30 s |

## Version

The owner's per-user platform metadata, one key per version, `base:version:<projectId>:<n>`,
so an append never rewrites earlier versions (R-D2).

| Field | Type | Rule |
|---|---|---|
| `n` | integer | 1, 2, 3… in order |
| `at` | ISO time | when the request finished |
| `summary` | string | the agent's account, cut to 1,000 characters on a whole character |
| `files` | string[] | paths from the request's `write_file`/`edit_file` calls |
| `otherFiles` | boolean | a command changed files it does not name |
| `artifactId` | integer | the shared archive `/workspace/.cache/out/app-<UTC time>.zip` (≤ 5 MiB; a new path each time, because re-sharing a path replaces its bytes: BUILD-26); requests before T084 shared `/workspace/.base/out/v<unix time>.zip` or one `app.zip` |
| `preview` | `{status, deploymentId, error, detail, logTail, readyAt, tookMs}` | see the states below; `error` is the reason (`build`, `push`, `timeout`, `canceled`, `tooLarge`, `missing`, `unreadable`, `refused`), `detail` the platform's own words, `tookMs` the deploy's `ready_at - created_at` |

## Request

Not stored as its own record: the chat session holds its messages, and the project's `request`
field holds its start, end and outcome, so the list can show a project as building.

## States

**Request**: `sending` → `working` → one of `finished`, `stopping` → `stopped`,
`stopped-at-limit` (15 minutes, FR-030), `failed`, `refused-for-credits`. Only `finished`, with a
shared archive, makes a version. A `request` whose `startedAt` is over 25 minutes old with no
`endedAt` reads as ended, and so does one whose `beatAt` is over 75 seconds old: the platform ends a request whose page closed at its next step.

**Version preview**: `preparing` → `ready`, or `failed` (the build failed, the upload was
refused, the archive was missing or over 5 MiB, or 15 minutes passed). A deploy is done only when
the poll shows `push_state: "failed"`, or `"pushed"` with a new `last_deployment_id` and a
terminal `ready_state` (R-C1).

**Published app**: none → `publishing` → `live(version n)`; `live` with a newer ready version
shows changes not published; `live` → `taking-down` → none (the address is freed). A failed
publish leaves the previous state, and the address keeps serving what it served.

## Validation (before anything is sent)

| Input | Rule | Where it is named |
|---|---|---|
| Description | not empty; at most 4,000 characters (the SDK's cap on a prompt) | beside the box (BUILD-13) |
| Published address | one DNS label, `^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$`, not reserved (`www api app admin mail smtp ns1 ns2 login auth ibl iblai`) | beside the field (PUB-02); a 409 "already in use" lands there too (PUB-03) |
| Version archive | present, ≤ 5 MiB | on the version (edge cases) |

## Who reads what

| Record | Owner | Other admins of the platform | Members |
|---|---|---|---|
| Base on a platform | read, write | read, write | read (public) |
| Project index and detail | read, write | read | refused by the platform |
| Versions | read, write | read | refused by the platform |
| The project's chat | read, send | read (history only) | refused by the platform |
