import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const native = vi.hoisted(() => ({
  addContextHandler: vi.fn(async (_handler: (ctx: unknown) => void, _type?: string) => ({ unsubscribe: vi.fn() })),
  setContext: vi.fn(async () => {}),
  joinContextGroup: vi.fn(),
}));
vi.mock("@openfin/core", () => ({ fin: { me: { interop: native } } }));

const organization = (id: string, name = "NatWest") => ({
  type: "fdc3.organization" as const, name, id: { SFDC: id },
});
const agent = () => ({
  addContextListener: vi.fn(async () => ({ unsubscribe: vi.fn() })),
  addIntentListener: vi.fn(async () => ({ unsubscribe: vi.fn() })),
  broadcast: vi.fn(async () => {}),
  joinUserChannel: vi.fn(),
});

class LocalChannel {
  static instances: LocalChannel[] = [];
  onmessage: ((event: { data: unknown }) => void) | null = null;
  postMessage = vi.fn();
  close = vi.fn();
  constructor(public name: string) { LocalChannel.instances.push(this); }
}

beforeEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
  LocalChannel.instances = [];
  vi.stubGlobal("BroadcastChannel", LocalChannel);
  window.history.replaceState({}, "", "/");
});
afterEach(() => {
  Reflect.deleteProperty(window, "fin");
  Reflect.deleteProperty(window, "fdc3");
  vi.unstubAllGlobals();
});

describe("HERE OpenFin context sharing", () => {
  it("registers exactly one organization handler, never joins a channel or broadcasts on startup", async () => {
    Object.assign(window, { fin: {} });
    const link = await import("@/lib/fdc3");
    await Promise.all([link.initializeContext(), link.initializeContext()]);
    await link.initializeContext();
    expect(native.addContextHandler).toHaveBeenCalledTimes(1);
    expect(native.addContextHandler).toHaveBeenCalledWith(expect.any(Function), "fdc3.organization");
    expect(native.joinContextGroup).not.toHaveBeenCalled();
    expect(native.setContext).not.toHaveBeenCalled();
    expect(link.getMode()).toBe("openfin");
    expect(LocalChannel.instances).toHaveLength(0);
  });

  it("sends a user selection through OpenFin once, using an FDC3 organization", async () => {
    Object.assign(window, { fin: {} });
    const link = await import("@/lib/fdc3");
    await link.initializeContext();
    link.selectOrganization({ id: "001A", name: "NatWest" });
    await vi.waitFor(() => expect(native.setContext).toHaveBeenCalledWith(organization("001A")));
    link.selectOrganization({ id: "001A", name: "NatWest" });
    expect(native.setContext).toHaveBeenCalledTimes(1);
  });

  it("delivers received context without echoing it and ignores duplicates and invalid contexts", async () => {
    Object.assign(window, { fin: {} });
    const link = await import("@/lib/fdc3");
    const listener = vi.fn();
    link.subscribe(listener);
    await link.initializeContext();
    const receive = native.addContextHandler.mock.calls[0]?.[0] as unknown as ((ctx: unknown) => void) | undefined;
    if (!receive) throw new Error("No registered context handler");
    receive(organization("001B", "Vanguard"));
    receive(organization("001B", "Vanguard"));
    receive({ type: "fdc3.contact", id: { email: "person@example.com" } });
    receive({ type: "fdc3.organization", id: { SFDC: 123 } });
    expect(listener).toHaveBeenCalledExactlyOnceWith(organization("001B", "Vanguard"));
    expect(link.getCurrent()?.id.SFDC).toBe("001B");
    expect(native.setContext).not.toHaveBeenCalled();
  });

  it("seeds a popped-out view locally and includes selection in subsequent pop-outs without broadcasting", async () => {
    Object.assign(window, { fin: {} });
    window.history.replaceState({}, "", "/w/calls?client=001C&name=NatWest%20Group");
    const link = await import("@/lib/fdc3");
    await link.initializeContext();
    expect(link.getCurrent()).toEqual(organization("001C", "NatWest Group"));
    expect(link.widgetUrl("signals")).toBe("/w/signals?client=001C&name=NatWest+Group");
    expect(native.setContext).not.toHaveBeenCalled();
  });

  it("uses injected FDC3 when OpenFin is absent, without joining channels", async () => {
    const fdc3 = agent();
    Object.assign(window, { fdc3 });
    const link = await import("@/lib/fdc3");
    await link.initializeContext();
    expect(link.getMode()).toBe("fdc3");
    expect(fdc3.addContextListener).toHaveBeenCalledWith("fdc3.organization", expect.any(Function));
    expect(fdc3.addIntentListener).toHaveBeenCalledWith("ViewClient360", expect.any(Function));
    link.selectOrganization({ id: "001D", name: "NatWest" });
    await vi.waitFor(() => expect(fdc3.broadcast).toHaveBeenCalledWith(organization("001D")));
    expect(fdc3.joinUserChannel).not.toHaveBeenCalled();
    expect(native.addContextHandler).not.toHaveBeenCalled();
  });

  it("keeps ordinary browser tabs in sync via BroadcastChannel only", async () => {
    const link = await import("@/lib/fdc3");
    await link.initializeContext();
    const bus = LocalChannel.instances[0];
    if (!bus) throw new Error("No local channel");
    expect(bus.name).toBe("here-sales-context");
    expect(link.getMode()).toBe("local");
    link.selectOrganization({ id: "001E", name: "NatWest" });
    await vi.waitFor(() => expect(bus.postMessage).toHaveBeenCalledWith(organization("001E")));
    bus.onmessage?.({ data: organization("001F", "Vanguard") });
    expect(link.getCurrent()?.id.SFDC).toBe("001F");
    expect(bus.postMessage).toHaveBeenCalledTimes(1);
  });
});