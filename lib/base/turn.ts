/**
 * One agent turn over the platform's chat socket, outside `<Chat>`: Base's machine check
 * (research.md R-B0) needs a command's real result before any project exists.
 */
import { PlatformError, kindOf } from "./dm";

/** The frames Base reads (research: the DM's chat consumer at b6bb4c510). */
export type Frame = {
  type?: string;
  value?: { name?: string; result?: string; tool_input?: Record<string, unknown> };
  data?: string;
  eos?: boolean;
  error?: string;
  error_code?: string;
  status_code?: number;
};

export type TurnRequest = {
  url: string;
  payload: Record<string, unknown>;
  timeoutMs: number;
};

/** Sends one prompt and resolves with every frame up to the end of the turn; a refusal rejects as a `PlatformError`. */
export function runTurn({ url, payload, timeoutMs }: TurnRequest): Promise<Frame[]> {
  return new Promise((resolve, reject) => {
    const frames: Frame[] = [];
    let settled = false;
    const ws = new WebSocket(url);
    const finish = (fn: () => void) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      ws.close();
      fn();
    };
    const timer = setTimeout(() => finish(() => reject(new PlatformError(0, "network", "timeout"))), timeoutMs);
    ws.onopen = () => ws.send(JSON.stringify(payload));
    ws.onmessage = (event) => {
      let frame: Frame;
      try {
        frame = JSON.parse(String(event.data));
      } catch {
        return;
      }
      frames.push(frame);
      const status = frame.status_code ?? 200;
      if (frame.error || status >= 400) {
        const code = status >= 400 ? status : 500;
        finish(() => reject(new PlatformError(code, kindOf(code, frame), frame)));
      } else if (frame.eos === true) finish(() => resolve(frames));
    };
    ws.onerror = () => finish(() => reject(new PlatformError(0, "network", null)));
    ws.onclose = () => finish(() => reject(new PlatformError(0, "network", "closed")));
  });
}
