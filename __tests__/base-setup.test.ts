import { afterEach, describe, expect, it, vi } from "vitest";
import { SKILL_DESCRIPTION, SKILL_TEXT } from "../lib/base/prompts";
import { MachineUnavailable, agentSettings, builderVersion, ensureBase, ranCommand, skillSlug, type PlatformSetup } from "../lib/base/setup";
import { runTurn, type Frame } from "../lib/base/turn";
import { fakePlatform } from "./fake-platform";

type Script = (sent: Record<string, unknown>, socket: FakeSocket) => void;

/** A chat socket that answers each prompt with `FakeSocket.script`. */
class FakeSocket {
  static script: Script = () => {};
  static last: FakeSocket | null = null;
  onopen?: () => void;
  onmessage?: (event: { data: string }) => void;
  onerror?: () => void;
  onclose?: () => void;
  sent: Record<string, unknown>[] = [];
  closed = false;
  constructor(readonly url: string) {
    FakeSocket.last = this;
    queueMicrotask(() => this.onopen?.());
  }
  send(data: string) {
    this.sent.push(JSON.parse(data));
    FakeSocket.script(JSON.parse(data), this);
  }
  emit(frame: object | string) {
    this.onmessage?.({ data: typeof frame === "string" ? frame : JSON.stringify(frame) });
  }
  close() {
    this.closed = true;
  }
}

/** The machine answers the check with the nonce it was given. */
const machineWorks: Script = (sent, socket) => {
  const nonce = /base-machine-(\w+)/.exec(String(sent.prompt))?.[1];
  socket.emit("not json");
  socket.emit({ type: "tool_call", value: { name: "execute", tool_input: { command: `echo base-machine-${nonce}` } } });
  socket.emit({ type: "tool_call.end", value: { name: "execute", result: `base-machine-${nonce}\n` } });
  socket.emit({ data: "", eos: true });
};

describe("one turn on the chat socket", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("sends the prompt and resolves with every frame up to the end", async () => {
    vi.stubGlobal("WebSocket", FakeSocket);
    FakeSocket.script = (_sent, socket) => {
      socket.emit({ data: "hi", eos: false });
      socket.emit({ data: "", eos: true });
    };
    const frames = await runTurn({ url: "wss://x/ws/langflow/", payload: { prompt: "p" }, timeoutMs: 1000 });
    expect(frames.map((f: Frame) => f.eos)).toEqual([false, true]);
    expect(FakeSocket.last?.sent).toEqual([{ prompt: "p" }]);
    expect(FakeSocket.last?.closed).toBe(true);
  });

  it("rejects a refusal by its status, a dropped socket, and a turn that never ends", async () => {
    vi.stubGlobal("WebSocket", FakeSocket);
    FakeSocket.script = (_sent, socket) => socket.emit({ error: "Insufficient", error_code: "payment_required", status_code: 402 });
    await expect(runTurn({ url: "u", payload: {}, timeoutMs: 1000 })).rejects.toMatchObject({ status: 402, kind: "credits" });
    FakeSocket.script = (_sent, socket) => socket.emit({ error: "An error occurred" });
    await expect(runTurn({ url: "u", payload: {}, timeoutMs: 1000 })).rejects.toMatchObject({ status: 500, kind: "server" });
    FakeSocket.script = (_sent, socket) => socket.onclose?.();
    await expect(runTurn({ url: "u", payload: {}, timeoutMs: 1000 })).rejects.toMatchObject({ kind: "network" });
    FakeSocket.script = (_sent, socket) => socket.onerror?.();
    await expect(runTurn({ url: "u", payload: {}, timeoutMs: 1000 })).rejects.toMatchObject({ kind: "network" });
    FakeSocket.script = () => {};
    await expect(runTurn({ url: "u", payload: {}, timeoutMs: 10 })).rejects.toMatchObject({ kind: "network", body: "timeout" });
  });
});

describe("Base on a platform", () => {
  afterEach(() => vi.unstubAllGlobals());

  const { subtle } = globalThis.crypto;
  const slugTaken = { status: 400, body: { slug: ["A skill with slug 'base-builder-8b6c1d2e' already exists for this platform."] } };
  const routes = (skill: { status: number; body: object } = { status: 201, body: {} }, found = [{ id: 7, slug: "base-builder-8b6c1d2e" }]) =>
    fakePlatform([
      ["POST", /\/users\/ada\/mentor-with-settings\/$/, () => ({ status: 201, body: { unique_id: "8b6c1d2e-agent" } })],
      ["PUT", /\/users\/ada\/mentors\/8b6c1d2e-agent\/settings\/$/, () => ({ body: {} })],
      ["POST", /\/orgs\/acme\/agent-skills\/$/, () => skill],
      ["GET", /\/orgs\/acme\/agent-skills\/\?search=base-builder-8b6c1d2e&limit=10$/, () => ({ body: { results: found } })],
      ["PATCH", /\/orgs\/acme\/agent-skills\/7\/$/, () => ({ body: {} })],
      ["POST", /\/users\/ada\/sessions\/$/, () => ({ body: { session_id: "check-session" } })],
    ]);

  it("does nothing on a platform already set up by this Base", async () => {
    const save = vi.fn<(patch: PlatformSetup) => Promise<void>>();
    const setup = { builderAgentId: "a1", machineCheckedAt: "t", builderVersion: await builderVersion("acme", "a1") };
    await expect(ensureBase({ org: "acme", admin: "ada", setup, save })).resolves.toBe("a1");
    expect(save).not.toHaveBeenCalled();
  });

  it("brings an older Base's agent and skill up to date without checking the machine again", async () => {
    const calls = routes(slugTaken);
    const save = vi.fn<(patch: PlatformSetup) => Promise<void>>(async () => {});
    const steps: string[] = [];
    const setup = { builderAgentId: "8b6c1d2e-agent", machineCheckedAt: "t", builderVersion: "older" };
    await expect(ensureBase({ org: "acme", admin: "ada", setup, save, onStep: (s) => steps.push(s) })).resolves.toBe("8b6c1d2e-agent");

    expect(steps).toEqual(["agent"]);
    expect(calls.map((c) => c.method)).toEqual(["PUT", "POST", "GET", "PATCH"]);
    expect(calls[3].body).toEqual({ description: SKILL_DESCRIPTION, instruction: SKILL_TEXT });
    expect(save).toHaveBeenCalledOnce();
    expect(save).toHaveBeenCalledWith({ ...setup, builderVersion: await builderVersion("acme", "8b6c1d2e-agent") });
  });

  it("refuses loudly when the skill's slug is taken by none it can find", async () => {
    routes(slugTaken, []);
    const setup = { builderAgentId: "8b6c1d2e-agent", machineCheckedAt: "t" };
    await expect(ensureBase({ org: "acme", admin: "ada", setup, save: async () => {} })).rejects.toMatchObject({ status: 400 });
  });

  it("creates the agent, saves its id at once, sets it up and records the machine check", async () => {
    vi.stubGlobal("WebSocket", FakeSocket);
    vi.stubGlobal("crypto", { randomUUID: () => "abcdef12-0000", subtle });
    FakeSocket.script = machineWorks;
    const calls = routes();
    const save = vi.fn<(patch: PlatformSetup) => Promise<void>>(async () => {});
    const steps: string[] = [];
    const agentId = await ensureBase({ org: "acme", admin: "ada", setup: {}, save, onStep: (s) => steps.push(s) });

    expect(agentId).toBe("8b6c1d2e-agent");
    expect(steps).toEqual(["agent", "machine"]);
    expect(calls.map((c) => c.method)).toEqual(["POST", "PUT", "POST", "POST"]);
    expect(calls[0].body).toMatchObject({ template_name: "ai-mentor", new_mentor_name: "base-builder" });
    expect(calls[1].body).toEqual(agentSettings("acme", "8b6c1d2e-agent"));
    expect(calls[2].body).toMatchObject({ slug: skillSlug("8b6c1d2e-agent"), mentor: "8b6c1d2e-agent", skill_type: "custom" });
    expect(save).toHaveBeenNthCalledWith(1, { builderAgentId: "8b6c1d2e-agent" });
    expect(save).toHaveBeenLastCalledWith({
      builderAgentId: "8b6c1d2e-agent",
      machineCheckedAt: expect.any(String),
      builderVersion: await builderVersion("acme", "8b6c1d2e-agent"),
    });
    expect(FakeSocket.last?.sent[0]).toMatchObject({
      flow: { name: "8b6c1d2e-agent", tenant: "acme", username: "ada", pathway: "8b6c1d2e-agent" },
      session_id: "check-session",
      token: "axd-tok",
    });
  });

  it("updates a skill an earlier setup made, and says so when the machine never ran the command", async () => {
    vi.stubGlobal("WebSocket", FakeSocket);
    vi.stubGlobal("crypto", { randomUUID: () => "abcdef12-0000", subtle });
    FakeSocket.script = (_sent, socket) => {
      socket.emit({ data: "the virtual machine is currently unavailable", eos: false });
      socket.emit({ data: "", eos: true });
    };
    routes(slugTaken);
    const save = vi.fn<(patch: PlatformSetup) => Promise<void>>(async () => {});
    await expect(ensureBase({ org: "acme", admin: "ada", setup: { builderAgentId: "8b6c1d2e-agent" }, save })).rejects.toBeInstanceOf(
      MachineUnavailable,
    );
    expect(save).not.toHaveBeenCalled();

    routes({ status: 403, body: { detail: "no" } });
    await expect(ensureBase({ org: "acme", admin: "ada", setup: { builderAgentId: "8b6c1d2e-agent" }, save })).rejects.toMatchObject({
      status: 403,
    });
  });

  it("proves the machine only by the command's own output", () => {
    const end = (result: string, name = "execute"): Frame => ({ type: "tool_call.end", value: { name, result } });
    expect(ranCommand([end("base-machine-n1\n")], "n1")).toBe(true);
    expect(ranCommand([end("base-machine-n1", "write_file")], "n1")).toBe(false);
    expect(ranCommand([{ type: "tool_call", value: { name: "execute" } }, end("")], "n1")).toBe(false);
  });
});
