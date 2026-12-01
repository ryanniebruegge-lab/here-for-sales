import type { ReactNode } from "react";
import { ExternalLink } from "lucide-react";
import { getConnections } from "@/lib/data.functions";
import { cn } from "@/lib/utils";
import { useQuery } from "@tanstack/react-query";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card";
import { overallStatus } from "@/lib/rules";
import { SOURCES, type SourceId } from "@/lib/sources";
import { widgetUrl } from "@/lib/fdc3";
import { Button } from "@/components/ui/button";

const ALL = Object.keys(SOURCES) as SourceId[];
const LABEL: Record<string, string> = { connected: "Live", error: "Error", "not-connected": "Not connected" };

function HeaderStatus({ sources }: { sources: SourceId[] }) {
  const { data } = useQuery(connectionsQuery);
  const get = (id: SourceId) => data?.find((c) => c.id === id) as { state?: string; detail?: string } | undefined;
  if (sources.length === 1) {
    const id = sources[0]!; const c = get(id);
    return (
      <span title={c?.detail} className="flex shrink-0 items-center gap-1.5 rounded-full bg-background/15 px-2.5 py-1 text-xs font-medium">
        <StatusDot state={c?.state} />{SOURCES[id].name} · {c ? LABEL[c.state ?? ""] ?? c.state : "Checking"}
      </span>
    );
  }
  const status = overallStatus(sources.map((id) => (data ? get(id)?.state ?? "not-connected" : undefined)));
  const live = sources.filter((id) => get(id)?.state === "connected").length;
  const META = {
    all: { dot: "connected", label: "All live" },
    some: { dot: "warn", label: `Partial · ${live} of ${sources.length}` },
    none: { dot: "error", label: "Disconnected" },
    checking: { dot: undefined, label: "Checking" },
  } as const;
  const m = META[status];
  return (
    <HoverCard openDelay={100} closeDelay={100}>
      <HoverCardTrigger asChild>
        <button type="button" aria-label={`Connections: ${m.label}`} className="flex shrink-0 items-center gap-1.5 rounded-full bg-background/15 px-2.5 py-1 text-xs font-medium">
          <StatusDot state={m.dot} />{m.label}
        </button>
      </HoverCardTrigger>
      <HoverCardContent align="end" className="w-64 p-3">
        <ul className="space-y-1.5 text-xs">
          {sources.map((id) => { const c = get(id); return (
            <li key={id}>
              <div className="flex items-center gap-2"><StatusDot state={c?.state} /><span className="flex-1 font-medium">{SOURCES[id].name}</span><span className="text-muted-foreground">{c ? LABEL[c.state ?? ""] ?? c.state : "Checking"}</span></div>
              {c?.detail && c.state !== "connected" && <p className="ml-4 mt-0.5 line-clamp-2 text-muted-foreground">{c.detail}</p>}
            </li>
          ); })}
        </ul>
      </HoverCardContent>
    </HoverCard>
  );
}

export const connectionsQuery = { queryKey: ["connections"], queryFn: () => getConnections(), staleTime: 60_000 };

export function StatusDot({ state }: { state?: string | undefined }) {
  return (
    <span className={cn("inline-block size-2 rounded-full",
      state === "connected" ? "bg-good" : state === "error" ? "bg-bad" : state === "warn" ? "bg-warn" : state ? "bg-muted-foreground/40" : "bg-warn animate-pulse")} />
  );
}

export function WidgetFrame({ id, title, tone, standalone, children, className, sources, popout = true, actions }: {
  popout?: boolean; actions?: ReactNode; sources?: SourceId[]; id: string; title: string; tone: string; standalone?: boolean | undefined; children: ReactNode; className?: string;
}) {
  return (
    <section data-tone={tone} className={cn("flex flex-col overflow-hidden rounded-xl border bg-card shadow-sm", standalone && "min-h-screen rounded-none border-0", className)}>
      <header className="flex items-center gap-3 bg-tone px-4 py-2.5 text-tone-foreground">
        <h2 className="min-w-0 flex-1 truncate font-display text-lg leading-tight">{title}</h2>
        {standalone && <HeaderStatus sources={sources ?? (ALL.filter((s) => SOURCES[s].tone === tone).length ? ALL.filter((s) => SOURCES[s].tone === tone) : ALL)} />}
        {actions}
        {!standalone && popout && (
          <Button variant="ghost" size="icon" type="button"
            aria-label={`Pop out ${title}`}
            title={`Pop out ${title}`}
            onClick={() => window.open(widgetUrl(id), `widget-${id}`, "popup=no")}
            className="rounded-md p-1.5 opacity-80 transition hover:bg-background/15 hover:opacity-100"
          >
            <ExternalLink className="size-4" />
          </Button>
        )}
      </header>
      <div className="min-h-0 flex-1 overflow-auto">{children}</div>
    </section>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="flex h-full min-h-32 items-center justify-center p-6 text-center text-sm text-muted-foreground">{children}</div>;
}

export function Loading() {
  return <div className="space-y-2 p-4">{[0, 1, 2, 3].map((i) => <div key={i} className="h-8 animate-pulse rounded bg-muted" />)}</div>;
}

export function ErrorNote({ error }: { error: unknown }) {
  return <Empty><span className="text-bad">Couldn't load: {(error as Error)?.message?.slice(0, 160)}</span></Empty>;
}
