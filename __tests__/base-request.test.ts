import { afterEach, describe, expect, it, vi } from "vitest";
import { LIMIT_MS, STALE_MS, clock, confirmLeave, elapsed, guardLeaving, isRunning } from "../lib/base/request";

const T0 = Date.parse("2026-12-03T10:00:00Z");

describe("a request's clock", () => {
  it("runs from its start until it ends or goes stale", () => {
    const startedAt = new Date(T0).toISOString();
    expect(isRunning(undefined, T0)).toBe(false);
    expect(isRunning({ startedAt }, T0 + LIMIT_MS)).toBe(true);
    expect(isRunning({ startedAt, endedAt: new Date(T0 + 1000).toISOString(), outcome: "finished" }, T0 + 2000)).toBe(
      false,
    );
    expect(isRunning({ startedAt }, T0 + STALE_MS)).toBe(false);
    // A running tab marks the request; a mark older than 75 seconds means that tab is gone.
    expect(isRunning({ startedAt, beatAt: new Date(T0 + 60_000).toISOString() }, T0 + 120_000)).toBe(true);
    expect(isRunning({ startedAt, beatAt: new Date(T0 + 60_000).toISOString() }, T0 + 140_000)).toBe(false);
  });

  it("counts agent time and prints it as a clock", () => {
    expect(elapsed(new Date(T0).toISOString(), T0 + 61_500)).toBe(61_500);
    expect(elapsed(new Date(T0).toISOString(), T0 - 5)).toBe(0);
    expect(clock(0)).toBe("0:00");
    expect(clock(61_500)).toBe("1:01");
    expect(clock(LIMIT_MS)).toBe("15:00");
    expect(clock(3_725_000)).toBe("1:02:05");
  });
});

describe("asking before leaving", () => {
  type Handler = (event: unknown) => void;
  const handlers: Record<string, Handler> = {};
  const listen = (type: string, fn: Handler) => (handlers[type] = fn);
  const unlisten = (type: string) => delete handlers[type];

  function stubPage(confirmed: boolean) {
    const confirm = vi.fn<(question: string) => boolean>(() => confirmed);
    vi.stubGlobal("window", { addEventListener: listen, removeEventListener: unlisten, confirm });
    vi.stubGlobal("document", { addEventListener: listen, removeEventListener: unlisten });
    vi.stubGlobal("location", { href: "https://base.example/platform/acme/projects/7", origin: "https://base.example", pathname: "/platform/acme/projects/7" });
    return confirm;
  }

  const click = (target: object, keys: Partial<MouseEvent> = {}) => {
    const event = { target: { closest: () => target }, preventDefault: vi.fn<() => void>(), stopPropagation: vi.fn<() => void>(), ...keys };
    handlers.click(event);
    return event;
  };
  const link = (href: string, target = "") => ({ tagName: "A", href, target });

  afterEach(() => {
    vi.unstubAllGlobals();
    for (const key of Object.keys(handlers)) delete handlers[key];
  });

  it("asks before a link or a sidebar row takes the page elsewhere, and stays when told to", () => {
    const confirm = stubPage(false);
    const undo = guardLeaving("Leave this project?");

    expect(click(link("https://base.example/platform/acme")).preventDefault).toHaveBeenCalled();
    expect(click({ tagName: "BUTTON" }).stopPropagation).toHaveBeenCalled();
    expect(confirm).toHaveBeenCalledWith("Leave this project?");
    expect(confirmLeave()).toBe(false);

    const unload = { preventDefault: vi.fn<() => void>(), returnValue: "x" };
    handlers.beforeunload(unload);
    expect(unload.preventDefault).toHaveBeenCalled();

    undo();
    expect(handlers.click).toBeUndefined();
    expect(confirmLeave()).toBe(true);
  });

  it("lets through what does not leave: new tabs, the same page, and anything once agreed", () => {
    const confirm = stubPage(false);
    const undo = guardLeaving("Leave this project?");
    expect(click(link("https://base.example/platform/acme", "_blank")).preventDefault).not.toHaveBeenCalled();
    expect(click(link("https://base.example/platform/acme"), { ctrlKey: true }).preventDefault).not.toHaveBeenCalled();
    expect(click(link("https://base.example/platform/acme/projects/7#chat")).preventDefault).not.toHaveBeenCalled();
    const event = { target: { closest: () => null }, preventDefault: vi.fn<() => void>(), stopPropagation: vi.fn<() => void>() };
    handlers.click(event);
    expect(event.preventDefault).not.toHaveBeenCalled();
    expect(confirm).not.toHaveBeenCalled();
    undo();

    stubPage(true);
    guardLeaving("Leave this project?")();
    const again = guardLeaving("Leave this project?");
    expect(click(link("https://elsewhere.example/")).preventDefault).not.toHaveBeenCalled();
    again();
  });
});
