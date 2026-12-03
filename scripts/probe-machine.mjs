#!/usr/bin/env node
// Probe whether the connected test platform runs agents' machines (research.md R-B0) and
// whether a text upload reaches one (R-B8). Creates an `E2E Base probe` agent, runs one
// request, prints yes/no per check, and always deletes the agent. Never prints the key.
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";

const env = Object.fromEntries(
  readFileSync(".env", "utf8")
    .split("\n")
    .map((l) => l.match(/^([A-Z_]+)=(.*)$/))
    .filter(Boolean)
    .map((m) => [m[1], m[2].trim().replace(/^["']|["']$/g, "")]),
);
const org = env.IBLAI_ORG;
const user = env.IBLAI_USERNAME;
const key = env.IBLAI_API_KEY;
if (!org || !user || !key || org === "main") {
  console.error("probe: .env needs IBLAI_ORG (not main), IBLAI_USERNAME and IBLAI_API_KEY");
  process.exit(2);
}
const domain = (env.IBLAI_DOMAIN || "iblai.app").replace(/^https?:\/\//, "");
const dm = `https://api.${domain}/dm/api/ai-mentor/orgs/${org}/users/${user}`;
const ws = `wss://asgi.data.${domain}/ws/langflow/`;
const auth = { Authorization: `Api-Token ${key}` };

async function call(method, url, body) {
  const res = await fetch(url, {
    method,
    headers: { ...auth, ...(body ? { "Content-Type": "application/json" } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${url.replace(dm, "…")} → ${res.status} ${text.slice(0, 300)}`);
  return text ? JSON.parse(text) : {};
}

function turn(mentor, sessionId, prompt, fileReferences) {
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(ws);
    const frames = [];
    const timer = setTimeout(() => {
      socket.close();
      reject(new Error("no end of turn within 8 minutes"));
    }, 8 * 60 * 1000);
    socket.addEventListener("open", () =>
      socket.send(
        JSON.stringify({
          flow: { name: mentor, tenant: org, username: user, pathway: mentor },
          session_id: sessionId,
          token: key,
          token_type: "api-token",
          prompt,
          ...(fileReferences ? { file_references: fileReferences } : {}),
        }),
      ),
    );
    socket.addEventListener("message", (event) => {
      let frame;
      try {
        frame = JSON.parse(event.data);
      } catch {
        return;
      }
      frames.push(frame);
      if (frame.error || frame.type === "error") {
        clearTimeout(timer);
        socket.close();
        reject(new Error(`chat refused: ${JSON.stringify(frame).slice(0, 300)}`));
      }
      if (frame.eos === true) {
        clearTimeout(timer);
        socket.close();
        resolve(frames);
      }
    });
    socket.addEventListener("error", () => {
      clearTimeout(timer);
      reject(new Error("chat socket failed"));
    });
  });
}

// The agent viewset deletes by `name` at users/<user>/<name>/ (a soft delete); the
// users/<user>/mentors/<uuid>/ detail view has no DELETE.
async function deleteAgent(uuid) {
  const detail = await call("GET", `${dm}/mentors/${uuid}/`);
  if (!detail.name) throw new Error("agent detail has no name");
  await call("DELETE", `${dm}/${encodeURIComponent(detail.name)}/`);
}

if (process.argv[2] === "--cleanup") {
  const uuid = process.argv[3];
  if (!/^[0-9a-f-]{36}$/.test(uuid ?? "")) {
    console.error("usage: probe-machine.mjs --cleanup <agent uuid>");
    process.exit(2);
  }
  await deleteAgent(uuid);
  console.log("agent: deleted");
  process.exit(0);
}

let mentor;
const marker = `base-probe-${randomBytes(6).toString("hex")}`;
const result = { machine: false, upload: false };
try {
  const created = await call("POST", `${dm}/mentor-with-settings/`, {
    template_name: "ai-mentor",
    new_mentor_name: `E2E Base probe ${marker.slice(-6)}`,
    mentor_visibility: "viewable_by_tenant_admins",
    metadata: { base: "probe" },
  });
  mentor = created.unique_id ?? created.mentor?.unique_id ?? created.mentor_unique_id;
  if (!mentor) throw new Error(`agent created but no unique_id in ${Object.keys(created).join(", ")}`);
  console.log("agent: created");

  await call("PUT", `${dm}/mentors/${mentor}/settings/`, {
    enable_virtual_machine: true,
    virtual_machine_egress: "none",
    allow_anonymous: false,
  });
  console.log("agent: machine on, no network");

  const session = await call("POST", `${dm}/sessions/`, { mentor });
  const sessionId = session.session_id ?? session.id;
  if (!sessionId) throw new Error(`session created but no id in ${Object.keys(session).join(", ")}`);

  const bytes = Buffer.from(`${marker}\n`);
  const fileName = "base-probe.txt";
  let fileReferences;
  try {
    const up = await call("POST", `${dm}/chat/files/upload-url/`, {
      session_id: sessionId,
      file_name: fileName,
      content_type: "text/plain",
      file_size: bytes.length,
    });
    const put = await fetch(up.upload_url, { method: "PUT", headers: { "Content-Type": "text/plain" }, body: bytes });
    if (!put.ok) throw new Error(`presigned upload → ${put.status}`);
    fileReferences = [
      { file_id: up.file_id, file_key: up.file_key, file_name: fileName, content_type: "text/plain", file_size: bytes.length },
    ];
    console.log("upload: accepted as text/plain");
  } catch (error) {
    console.log(`upload: refused (${error.message})`);
  }

  const frames = await turn(
    mentor,
    sessionId,
    "Use your execute tool to run exactly: nproc; free -m; df -h /workspace; ls -R / 2>/dev/null | grep -m1 base-probe.txt" +
      (fileReferences ? "; then cat the uploaded file base-probe.txt from its path in the machine." : ".") +
      " Reply with the raw output only.",
    fileReferences,
  );
  const tools = frames.filter((f) => f.type === "tool_call" || f.type === "tool_call.end");
  result.machine = tools.some((f) => (f.value?.name ?? f.name) === "execute" && f.type === "tool_call.end");
  const all = JSON.stringify(frames);
  result.upload = Boolean(fileReferences) && all.includes(marker);
  console.log(`machine: ${result.machine ? "yes, an execute result came back" : "no execute result"}`);
  if (!result.machine) {
    console.log(`frame keys seen: ${[...new Set(frames.flatMap((f) => Object.keys(f)))].join(", ")}`);
    for (const f of frames.filter((f) => f.detail)) console.log(`detail frame: ${JSON.stringify(f.detail).slice(0, 300)}`);
  }
  if (process.argv.includes("--verbose"))
    for (const f of frames)
      if (!f.progress) console.log(`frame: ${JSON.stringify(f).replace(/https:\/\/[^"\s]+/g, "<url>").slice(0, 400)}`);
  const reply = frames.map((f) => (typeof f.data === "string" ? f.data : "")).join("");
  console.log(`reply (agent's own text, first 600 chars): ${reply.slice(0, 600).replace(/\s+/g, " ")}`);
  console.log(`upload in machine: ${result.upload ? "yes, its contents came back" : "no"}`);
} catch (error) {
  console.log(`probe failed: ${error.message}`);
} finally {
  if (mentor) {
    try {
      await deleteAgent(mentor);
      console.log("agent: deleted");
    } catch (error) {
      console.log(`agent: NOT deleted (${error.message}); run: node scripts/probe-machine.mjs --cleanup ${mentor}`);
    }
  }
}
process.exit(result.machine && result.upload ? 0 : 1);
