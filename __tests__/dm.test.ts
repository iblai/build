import { describe, it, expect, beforeEach, vi } from "vitest";

/**
 * lib/base/dm.ts — the browser's one DM client: the session's DM token, JSON and
 * multipart bodies, and every refusal classified so the UI can name it (FR-027).
 */

const load = async () => await import("../lib/base/dm");

function stub(token: string | null, response: () => Promise<Response>) {
  const store: Record<string, string> = token ? { dm_token: token } : {};
  const ls = { getItem: (k: string) => store[k] ?? null };
  vi.stubGlobal("localStorage", ls);
  vi.stubGlobal("window", { localStorage: ls, location: { pathname: "/" } });
  const fetchMock = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(response);
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

const json = (status: number, body: unknown) =>
  Promise.resolve(new Response(JSON.stringify(body), { status }));

beforeEach(() => {
  vi.resetModules();
  vi.unstubAllGlobals();
  process.env.NEXT_PUBLIC_API_BASE_URL = "https://api.example.test";
});

describe("dmFetch", () => {
  it("sends the session's DM token and parses JSON", async () => {
    const fetchMock = stub("tok", () => json(200, { ok: 1 }));
    const { dmFetch } = await load();
    expect(await dmFetch("/api/core/x/")).toEqual({ ok: 1 });
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.example.test/dm/api/core/x/");
    expect((init.headers as Record<string, string>).Authorization).toBe("Token tok");
    expect(init.method).toBe("GET");
  });

  it("posts JSON with its content type, and a form as is", async () => {
    const fetchMock = stub("tok", () => json(201, {}));
    const { dmFetch } = await load();
    await dmFetch("/a/", { json: { a: 1 } });
    let init = fetchMock.mock.calls[0][1] as RequestInit;
    expect(init.method).toBe("POST");
    expect(init.body).toBe('{"a":1}');
    expect((init.headers as Record<string, string>)["Content-Type"]).toBe("application/json");

    const form = new FormData();
    await dmFetch("/b/", { method: "PATCH", form });
    init = fetchMock.mock.calls[1][1] as RequestInit;
    expect(init.method).toBe("PATCH");
    expect(init.body).toBe(form);
    expect((init.headers as Record<string, string>)["Content-Type"]).toBeUndefined();
  });

  it("refuses to call without a session, as signed out", async () => {
    const fetchMock = stub(null, () => json(200, {}));
    const { dmFetch, PlatformError } = await load();
    await expect(dmFetch("/x/")).rejects.toMatchObject({ kind: "signedOut" });
    await expect(dmFetch("/x/")).rejects.toBeInstanceOf(PlatformError);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([
    [400, "invalid"],
    [401, "signedOut"],
    [402, "credits"],
    [403, "forbidden"],
    [404, "notFound"],
    [409, "conflict"],
    [429, "busy"],
    [500, "server"],
    [503, "server"],
  ])("classifies %i as %s and keeps the body", async (status, kind) => {
    stub("tok", () => json(status, { detail: "x" }));
    const { dmFetch } = await load();
    await expect(dmFetch("/x/")).rejects.toMatchObject({ status, kind, body: { detail: "x" } });
  });

  it("classifies a 429 as a spend cap only when the platform says so", async () => {
    stub("tok", () => json(429, { error_code: "spend_cap_exceeded", message: "x" }));
    const { dmFetch } = await load();
    await expect(dmFetch("/x/")).rejects.toMatchObject({ status: 429, kind: "spendCap" });
  });

  it("names a data-layer query's failure by its status, and anything else as the server's", async () => {
    const { errorKind, PlatformError } = await load();
    expect(errorKind(new PlatformError(402, "credits", null))).toBe("credits");
    expect(errorKind({ status: 429, data: { detail: "throttled" } })).toBe("busy");
    expect(errorKind({ status: 429, data: { error_code: "spend_cap_exceeded" } })).toBe("spendCap");
    expect(errorKind({ status: "FETCH_ERROR", error: "x" })).toBe("network");
    expect(errorKind(new TypeError("x"))).toBe("server");
    expect(errorKind(null)).toBe("server");
  });

  it("classifies a failed connection as network", async () => {
    stub("tok", () => Promise.reject(new TypeError("Failed to fetch")));
    const { dmFetch } = await load();
    await expect(dmFetch("/x/")).rejects.toMatchObject({ status: 0, kind: "network" });
  });

  it("reads a field's first error from a 400 body", async () => {
    stub("tok", () => json(400, { subdomain: ["Use lowercase letters."], other: "x" }));
    const { dmFetch, fieldError } = await load();
    const error = await dmFetch("/x/").catch((e: unknown) => e);
    expect(fieldError(error, "subdomain")).toBe("Use lowercase letters.");
    expect(fieldError(error, "other")).toBe("x");
    expect(fieldError(error, "missing")).toBeUndefined();
    expect(fieldError(new Error("no"), "subdomain")).toBeUndefined();
  });

  it("keeps a non-JSON body as text", async () => {
    stub("tok", () => Promise.resolve(new Response("<html>bad gateway</html>", { status: 502 })));
    const { dmFetch } = await load();
    await expect(dmFetch("/x/")).rejects.toMatchObject({ kind: "server", body: "<html>bad gateway</html>" });
  });

  it("returns null for an empty success", async () => {
    stub("tok", () => Promise.resolve(new Response(null, { status: 204 })));
    const { dmFetch } = await load();
    expect(await dmFetch("/x/", { method: "DELETE" })).toBeNull();
  });
});
