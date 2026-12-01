import { useQuery } from "@tanstack/react-query";
import { getMarketing } from "@/lib/sources.functions";
import { useSelectedClient } from "@/lib/use-client";
import { useState } from "react";
import { engagementWindow, type EngagementWindow } from "@/lib/rules";
import { SectionBar } from "./SectionBar";
import type { Engagement } from "@/lib/sources.functions";
import { Empty, ErrorNote, Loading, WidgetFrame } from "./WidgetFrame";

const ago = (d: string | null) => {
  if (!d) return "never";
  const n = Math.floor((Date.now() - new Date(d).getTime()) / 86_400_000);
  return n <= 0 ? "today" : `${n}d ago`;
};

export function Marketing({ standalone }: { standalone?: boolean | undefined }) {
  const sel = useSelectedClient();
  const q = useQuery({
    queryKey: ["hubspot", "marketing", sel?.name], enabled: !!sel,
    queryFn: () => getMarketing({ data: { name: sel!.name } }), staleTime: 120_000,
  });
  const max = Math.max(1, ...(q.data?.contacts.map((c) => c.opens) ?? [1]));
  return (
    <WidgetFrame id="marketing" title="Marketing engagement" tone="hubspot" standalone={standalone}>
      {!sel ? <Empty>Pick a client to see who's opening your emails.</Empty>
        : q.isLoading ? <Loading /> : q.error ? <ErrorNote error={q.error} /> : !q.data?.contacts.length ? <Empty>No HubSpot contacts at {sel.name}.</Empty> : (
        <div>
          <div className="grid p-4 grid-cols-3 gap-2">
            {[["Contacts", q.data.total], ["Email opens", q.data.opens], ["Clicks", q.data.clicks]].map(([l, v]) => (
              <div key={l as string} className="rounded-lg bg-tone-soft p-2.5">
                <p className="font-display text-2xl leading-none text-tone-ink tabular-nums">{Number(v).toLocaleString()}</p>
                <p className="mt-1 text-[10px] uppercase tracking-wider text-muted-foreground">{l}</p>
              </div>
            ))}
          </div>
          <Windows contacts={q.data.contacts} max={max} />
        </div>
      )}
    </WidgetFrame>
  );
}

const LABEL: Record<EngagementWindow, string> = { recent: "Last 30 days", previous: "30–60 days ago", quiet: "Quiet · 60+ days" };

function Person({ c, max }: { c: Engagement; max: number }) {
  return (
    <li>
      <a href={c.url} target="_blank" rel="noreferrer" className="group block px-4 py-2 hover:bg-tone-soft/60">
        <div className="flex items-baseline justify-between gap-2 text-sm">
          <span className="truncate font-medium group-hover:underline">{c.name}</span>
          <span className="shrink-0 text-xs tabular-nums text-muted-foreground">last {ago(c.last)}</span>
        </div>
        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
          <div className="h-full rounded-full bg-tone" style={{ width: `${(c.opens / max) * 100}%` }} />
        </div>
        <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{c.title ?? "—"} · {c.opens} {c.opens === 1 ? "open" : "opens"} · {c.clicks} {c.clicks === 1 ? "click" : "clicks"}</p>
      </a>
    </li>
  );
}

function Windows({ contacts, max }: { contacts: Engagement[]; max: number }) {
  const [showQuiet, setShowQuiet] = useState(false);
  return (
    <>
      {(["recent", "previous", "quiet"] as const).map((w) => {
        const rows = contacts.filter((c) => engagementWindow(c.last) === w);
        if (!rows.length) return null;
        const hidden = w === "quiet" && !showQuiet;
        return (
          <div key={w}>
            {w === "quiet"
              ? <button type="button" onClick={() => setShowQuiet((v) => !v)} className="block w-full text-left" aria-expanded={showQuiet}><SectionBar label={`${LABEL[w]} · ${showQuiet ? "hide" : "show"}`} count={rows.length} /></button>
              : <SectionBar label={LABEL[w]} count={rows.length} />}
            {!hidden && <ul className="divide-y">{rows.map((c) => <Person key={c.id} c={c} max={max} />)}</ul>}
          </div>
        );
      })}
    </>
  );
}
