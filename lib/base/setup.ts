/**
 * Base on a platform (research.md R-B0, R-B1; FR-010; BUILD-05): its agent, the agent's settings
 * and private skill, and a check that the agent's machine runs a command, recorded under
 * `apps.base` in organization metadata (data-model.md PlatformSetup).
 */
import config from "../iblai/config";
import { dmFetch, fieldError } from "./dm";
import { createSession } from "./projects";
import { SKILL_DESCRIPTION, SKILL_TEXT, machineCheckRequest, systemPrompt } from "./prompts";
import { runTurn, type Frame } from "./turn";

export type PlatformSetup = { builderAgentId?: string; machineCheckedAt?: string; builderVersion?: string };
export type SetupStep = "agent" | "machine";

/** The platform runs no machines for its agents: building is not available there. */
export class MachineUnavailable extends Error {
  constructor() {
    super("the agent's machine did not run a command");
    this.name = "MachineUnavailable";
  }
}

const enc = encodeURIComponent;

/** The private skill's slug, which is also its name to the agent. */
export const skillSlug = (agentId: string) => `base-builder-${agentId.slice(0, 8)}`;

/** Every setting of Base's agent, sent as one partial update: creating an agent drops these. */
export const agentSettings = (org: string, agentId: string) => ({
  system_prompt: systemPrompt(org, skillSlug(agentId)),
  enable_virtual_machine: true,
  virtual_machine_egress: "none",
  // Otherwise <Chat> hides the agent's tool calls.
  show_reasoning: true,
  disable_chathistory: false,
  enable_memory_component: false,
  mentor_visibility: "viewable_by_tenant_admins",
  allow_anonymous: false,
  allowed_file_upload_extensions: [],
  metadata: { base: "builder" },
});

/** A digest of what Base sends its agent: a platform set up by an older Base gets the current one. */
export async function builderVersion(org: string, agentId: string): Promise<string> {
  const text = JSON.stringify([agentSettings(org, agentId), SKILL_DESCRIPTION, SKILL_TEXT]);
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));
  return Array.from(digest.slice(0, 8), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** True when a turn's frames hold the check's command result. */
export const ranCommand = (frames: Frame[], nonce: string) =>
  frames.some(
    (f) => f.type === "tool_call.end" && f.value?.name === "execute" && String(f.value.result ?? "").includes(`base-machine-${nonce}`),
  );

async function checkMachine(org: string, admin: string, agentId: string) {
  const nonce = crypto.randomUUID().slice(0, 8);
  const sessionId = await createSession(org, admin, agentId);
  const frames = await runTurn({
    url: `${config.baseWsUrl()}/ws/langflow/`,
    payload: {
      flow: { name: agentId, tenant: org, username: admin, pathway: agentId },
      session_id: sessionId,
      token: localStorage.getItem("axd_token") ?? "",
      prompt: machineCheckRequest(nonce),
    },
    timeoutMs: 5 * 60 * 1000,
  });
  // A machine the platform refused still ends the turn, and tells only the model: a real result is the proof.
  if (!ranCommand(frames, nonce)) throw new MachineUnavailable();
}

/**
 * Base's agent on `org`, set up the first time anyone builds there and again when Base's instructions change. `save` merges into `apps.base`;
 * the agent's id is saved as soon as it exists, and the check's time only after a real result.
 */
export async function ensureBase({
  org,
  admin,
  setup,
  save,
  onStep,
}: {
  org: string;
  admin: string;
  setup: PlatformSetup;
  save: (patch: PlatformSetup) => Promise<void>;
  onStep?: (step: SetupStep) => void;
}): Promise<string> {
  let agentId = setup.builderAgentId;
  if (agentId && setup.machineCheckedAt && setup.builderVersion === (await builderVersion(org, agentId))) return agentId;
  onStep?.("agent");
  const users = `/api/ai-mentor/orgs/${enc(org)}/users/${enc(admin)}`;
  const skills = `/api/ai-mentor/orgs/${enc(org)}/agent-skills/`;
  if (!agentId) {
    const agent = await dmFetch<{ unique_id: string }>(`${users}/mentor-with-settings/`, {
      json: {
        template_name: "ai-mentor",
        new_mentor_name: "base-builder",
        display_name: "Base",
        description: "Builds the apps this platform's admins describe in Base.",
      },
    });
    agentId = agent.unique_id;
    await save({ builderAgentId: agentId });
  }
  await dmFetch(`${users}/mentors/${agentId}/settings/`, { method: "PUT", json: agentSettings(org, agentId) });
  const slug = skillSlug(agentId);
  const text = { description: SKILL_DESCRIPTION, instruction: SKILL_TEXT };
  try {
    // Private to Base's agent, which it reaches without an assignment.
    await dmFetch(skills, { json: { name: "Base builder", slug, ...text, mentor: agentId, skill_type: "custom", enabled: true } });
  } catch (error) {
    // An earlier setup on this platform made the skill: bring its text up to date.
    if (!fieldError(error, "slug")) throw error;
    // Without `limit` the platform answers a bare list instead of a page.
    const found = await dmFetch<{ results: { id: number; slug: string }[] }>(`${skills}?search=${enc(slug)}&limit=10`);
    const skill = found.results.find((s) => s.slug === slug);
    if (!skill) throw error;
    await dmFetch(`${skills}${skill.id}/`, { method: "PATCH", json: text });
  }
  let machineCheckedAt = setup.machineCheckedAt;
  if (!machineCheckedAt) {
    onStep?.("machine");
    await checkMachine(org, admin, agentId);
    machineCheckedAt = new Date().toISOString();
  }
  await save({ builderAgentId: agentId, machineCheckedAt, builderVersion: await builderVersion(org, agentId) });
  return agentId;
}
