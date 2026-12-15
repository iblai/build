# Data Model: Apps Start From ibl.ai's Base Skills

No new stored entity. Two existing ones change in meaning, and one goes.

## PlatformSetup (organization metadata `apps.base`, unchanged shape)

| Field | Change |
|---|---|
| `builderAgentId` | unchanged |
| `machineCheckedAt` | Now the time the check last **fetched the base skills**, not just ran a command. It is written only after a check whose output holds the nonce and a skill count above 0. |
| `builderVersion` | The digest now covers the new settings (`virtual_machine_egress: "public"`), the new system prompt and the new skill text, so every platform set up earlier is behind. A version that differs from the current one re-runs the machine check, not only the settings update (research.md R5). |

**Validation**: `machineCheckedAt` is never written from a check that ran no command, printed no nonce or fetched no skills. The setup then fails with `SkillsUnreachable` (below) and nothing is saved.

## BuilderAgent settings (the agent's settings on the platform)

| Setting | Before | After |
|---|---|---|
| `virtual_machine_egress` | `"none"` | `"public"` |
| `system_prompt` | restore from the upload, then work | fetch `iblai/base`, lay the starter under kept files, adapt, then work ([contracts/agent-instructions.md](contracts/agent-instructions.md)) |
| private skill `instruction` | a map of Base's starter | Base's rules only: token-free adaptation, text, look, hosting (the hand-over and the platform pin are system-prompt steps 5 and 4, the prompt being per platform) |

## Setup failures (named in Base's words, `useErrorText`)

| Name | When | Text (en) |
|---|---|---|
| `MachineUnavailable` (existing) | the check ran no command at all | unchanged |
| `SkillsUnreachable` (new) | a command ran, but its output lacks the nonce or shows 0 skills (internet refused for the platform's machines, GitHub down) | "Base's builder can't reach ibl.ai's skills on this platform, so it can't build here yet. Try again in a few minutes; if it still can't, ask ibl.ai to let its agents' machines reach GitHub." (the next step fits both causes) |

## Gone

- **Starter upload** (`base-starter.zip.b64.txt`, `StarterProblem` `load`/`refused`/`upload`, strings `Project.starter.*`).
