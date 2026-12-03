/**
 * A turn as the platform saved it (spec Edge Cases: a dropped connection): the SDK keeps tool
 * calls only for the turn it streamed, while the session's history keeps every reply with its
 * calls and their results under `additional_kwargs.__intermediate_messages__`.
 */
import { dmFetch } from "./dm";
import type { ToolCall } from "./versions";

type Entry = {
  type?: string;
  data?: {
    type?: string;
    name?: string;
    content?: unknown;
    tool_call_id?: string;
    tool_calls?: { id?: string; name?: string; args?: Record<string, unknown> }[];
  };
};
type Message = { type?: string; content?: string; timestamp?: string; additional_kwargs?: { __intermediate_messages__?: Entry[] } };

export type SavedReply = { content: string; calls: ToolCall[] };

const enc = encodeURIComponent;

/** The platform's `2026-12-03 20:54:43.554836+00:00`, which not every browser parses as is. */
const timeOf = (stamp: string) => Date.parse(stamp.replace(" ", "T").replace(/(\.\d{3})\d+/, "$1"));

/** A saved reply's tool calls, each with its result. */
export function callsOf(entries: Entry[]): ToolCall[] {
  const results = new Map<string, string>();
  for (const { data } of entries) {
    if (data?.type === "tool" && data.tool_call_id) results.set(data.tool_call_id, typeof data.content === "string" ? data.content : JSON.stringify(data.content ?? ""));
  }
  return entries.flatMap(({ data }) =>
    (data?.tool_calls ?? []).map((call) => ({ name: call.name ?? "", input: call.args ?? {}, result: (call.id && results.get(call.id)) ?? null })),
  );
}

/** The newest agent reply in `sessionId` saved at or after `since`, or null when the platform holds none. */
export async function savedReply(org: string, me: string, sessionId: string, since: string): Promise<SavedReply | null> {
  const body = await dmFetch<{ results?: Message[] }>(`/api/ai-mentor/orgs/${enc(org)}/users/${enc(me)}/sessions/${enc(sessionId)}/`);
  const after = Date.parse(since);
  const reply = (body.results ?? [])
    .filter((m) => m.type === "ai" && m.timestamp && timeOf(m.timestamp) >= after)
    .sort((a, b) => timeOf(b.timestamp!) - timeOf(a.timestamp!))[0];
  if (!reply) return null;
  return { content: reply.content ?? "", calls: callsOf(reply.additional_kwargs?.__intermediate_messages__ ?? []) };
}
