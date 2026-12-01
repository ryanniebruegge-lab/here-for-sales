// HERE owns the broker and channel membership. Initialize at client startup, before
// source data loads. Only user selections send context; received contexts never echo.
export interface OrgContext { type: "fdc3.organization"; name: string; id: { SFDC: string } }

type OpenFinInterop = Pick<import("@openfin/core").OpenFin.InteropClient, "addContextHandler" | "setContext">;
interface Fdc3Api {
  addContextListener(type: string, handler: (ctx: unknown) => void): Promise<unknown>;
  addIntentListener(intent: string, handler: (ctx: unknown) => void): Promise<unknown>;
  broadcast(ctx: OrgContext): Promise<void>;
}
type HostWindow = Window & { fin?: unknown; fdc3?: Fdc3Api };
type Listener = (ctx: OrgContext) => void;
const listeners = new Set<Listener>();
let current: OrgContext | null = null;
let mode: "openfin" | "fdc3" | "local" | "none" = "none";
let bc: BroadcastChannel | null = null;
let interop: OpenFinInterop | null = null;
let desktopAgent: Fdc3Api | null = null;
let initializing: Promise<void> | null = null;
let started = false;
const modeListeners = new Set<() => void>();

function deliver(ctx: unknown) {
  if (!ctx || typeof ctx !== "object") return;
  const c = ctx as Partial<OrgContext>;
  if (c.type !== "fdc3.organization" || typeof c.id?.SFDC !== "string" || !c.id.SFDC) return;
  if (current?.id.SFDC === c.id.SFDC) return;
  current = { type: c.type, id: { SFDC: c.id.SFDC }, name: typeof c.name === "string" ? c.name : c.id.SFDC };
  const selected = current;
  listeners.forEach((l) => l(selected));
}

function setMode(next: typeof mode) {
  if (mode === next) return;
  if (next === "openfin" || next === "fdc3") { bc?.close(); bc = null; }
  mode = next;
  modeListeners.forEach((l) => l());
}

async function attachHost() {
  const host = window as HostWindow;
  if (mode === "openfin" || mode === "fdc3") return;
  if (host.fin) {
    try {
      // Import only in the browser after HERE injects fin; never instantiate its stub in SSR.
      const { fin } = await import("@openfin/core");
      const api = fin.me.interop;
      await api.addContextHandler(deliver, "fdc3.organization");
      interop = api;
      setMode("openfin");
      return;
    } catch (error) {
      console.warn("HERE OpenFin context registration failed", error);
    }
  }
  if (host.fdc3) {
    const api = host.fdc3;
    await api.addContextListener("fdc3.organization", deliver);
    desktopAgent = api;
    setMode("fdc3");
    // Intents are optional; failing to register one must not break context sharing.
    try { await api.addIntentListener("ViewClient360", deliver); }
    catch (error) { console.warn("HERE ViewClient360 intent registration failed", error); }
    return;
  }
  // Never substitute a cross-channel browser bus for a detected HERE broker.
  if (!host.fin && !bc && "BroadcastChannel" in window) {
    bc = new BroadcastChannel("here-sales-context");
    bc.onmessage = (e) => deliver(e.data);
    setMode("local");
  }
}

/** Idempotent client startup: call from effects, not module evaluation or render. */
export function initializeContext(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (!started) {
    started = true;
    const u = new URLSearchParams(window.location.search);
    const cid = u.get("client"), cname = u.get("name");
    if (cid && cname) deliver({ type: "fdc3.organization", name: cname, id: { SFDC: cid } });
    const ready = () => { void initializeContext(); };
    window.addEventListener("fdc3Ready", ready);
    window.addEventListener("finReady", ready);
  }
  if (!initializing) {
    initializing = attachHost().catch((error: unknown) => {
      console.warn("HERE context registration failed", error);
    }).finally(() => { initializing = null; });
  }
  return initializing;
}

export const getMode = () => mode;
export const onModeChange = (l: () => void) => { modeListeners.add(l); return () => { modeListeners.delete(l); }; };
export const getCurrent = () => current;
export function subscribe(l: Listener) { listeners.add(l); return () => { listeners.delete(l); }; }

/** Call ONLY from a user interaction handler. */
export function selectOrganization(account: { id: string; name: string }) {
  const ctx: OrgContext = { type: "fdc3.organization", name: account.name, id: { SFDC: account.id } };
  if (current?.id.SFDC === ctx.id.SFDC) return;
  current = ctx;
  listeners.forEach((l) => l(ctx));
  void initializeContext().then(async () => {
    if (interop) await interop.setContext(ctx);
    else if (desktopAgent) await desktopAgent.broadcast(ctx);
    else bc?.postMessage(ctx);
  }).catch((error: unknown) => { console.warn("HERE context broadcast failed", error); });
}

/** Seed new views without sending context or altering their broker-assigned channel. */
export function widgetUrl(id: string) {
  const query = current ? `?${new URLSearchParams({ client: current.id.SFDC, name: current.name })}` : "";
  return `/w/${encodeURIComponent(id)}${query}`;
}
