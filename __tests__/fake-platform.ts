import { vi } from "vitest";

export type Call = { method: string; url: string; body: unknown };
type Reply = { status?: number; body?: unknown };
export type Route = [method: string, url: RegExp, reply: (call: Call) => Reply | Promise<Reply>];

/** Stubs the browser's session and `fetch` with `routes`; returns every call made, in order. */
export function fakePlatform(routes: Route[]): Call[] {
  const calls: Call[] = [];
  const store: Record<string, string> = { dm_token: "dm-tok", axd_token: "axd-tok" };
  const ls = { getItem: (key: string) => store[key] ?? null };
  vi.stubGlobal("localStorage", ls);
  vi.stubGlobal("window", { localStorage: ls, location: { pathname: "/platform/acme" } });
  // The layout's CreditExhaustionHandler, taking a credits refusal's event.
  const page = new EventTarget();
  page.addEventListener("creditsexhausted", (event) => event.preventDefault());
  vi.stubGlobal("document", page);
  vi.stubGlobal(
    "fetch",
    vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(async (url, init) => {
      const method = init?.method ?? "GET";
      const body = typeof init?.body === "string" ? JSON.parse(init.body) : (init?.body ?? null);
      const call = { method, url, body };
      calls.push(call);
      const route = routes.find(([m, re]) => m === method && re.test(url));
      const reply = route ? await route[2](call) : { status: 404, body: { detail: "no route" } };
      const status = reply.status ?? 200;
      return new Response(status === 204 || reply.body === undefined ? null : JSON.stringify(reply.body), { status });
    }),
  );
  return calls;
}
