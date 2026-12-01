import { useState } from "react";
import { useQueries, useQuery } from "@tanstack/react-query";
import { ExternalLink, RefreshCw, Search, Sparkles } from "lucide-react";
import { getClient360, getClientBrief, searchAccounts, SF_BASE } from "@/lib/data.functions";
import { getCalls, getMarketing, getRequests, getSignals } from "@/lib/sources.functions";
import { cn } from "@/lib/utils";
import { selectOrganization } from "@/lib/fdc3";
import { useSelectedClient } from "@/lib/use-client";
import { SOURCES, type SourceId } from "@/lib/sources";
import { money, shortDate } from "@/lib/format";
import { Empty, ErrorNote, Loading, WidgetFrame } from "./WidgetFrame";

export function ClientPicker() {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const res = useQuery({ queryKey: ["accounts", q], queryFn: () => searchAccounts({ data: { q } }), enabled: open, staleTime: 60_000 });
  return (
    <div className="relative w-full max-w-sm">
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
      <input
        value={q} onChange={(e) => setQ(e.target.value)} onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 150)}
        placeholder="Find a client…" aria-label="Find a client"
        className="h-10 w-full rounded-lg border bg-card pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-ring"
      />
      {open && (
        <ul className="absolute z-20 mt-1 max-h-80 w-full overflow-auto rounded-lg border bg-popover py-1 shadow-lg">
          {res.isLoading && <li className="px-3 py-2 text-sm text-muted-foreground">Searching…</li>}
          {res.data?.map((a) => (
            <li key={a.id}>
              <button onMouseDown={() => { selectOrganization(a); setQ(""); setOpen(false); }} className="flex w-full justify-between px-3 py-2 text-left text-sm hover:bg-accent">
                <span className="truncate">{a.name}</span><span className="text-xs text-muted-foreground">{a.industry}</span>
              </button>
            </li>
          ))}
          {res.data?.length === 0 && <li className="px-3 py-2 text-sm text-muted-foreground">No matches</li>}
        </ul>
      )}
    </div>
  );
}

function Section({ tone, title, children }: { tone: string; title: string; children: React.ReactNode }) {
  return (
    <div data-tone={tone} className="border-l-4 border-tone bg-tone-soft/40 px-4 py-3">
      <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-tone-ink">{title}</p>
      {children}
    </div>
  );
}

const LINKS: { id: string; source: SourceId; label: string }[] = [
  { id: "signals", source: "slack", label: "Signals" },
  { id: "marketing", source: "hubspot", label: "Marketing" },
  { id: "requests", source: "jira", label: "Product requests" },
  { id: "calls", source: "gong", label: "Calls" },
  { id: "tickets", source: "zendesk", label: "Support tickets" },
];

const sfLink = (obj: string, id: string) => `${SF_BASE}/lightning/r/${obj}/${id}/view`;
const ext = { target: "_blank", rel: "noopener noreferrer" } as const;

function Brief({ name, base }: { name: string; base: string }) {
  const n = { data: { name } };
  const enabled = !!name;
  const [sig, mkt, req, cal] = useQueries({ queries: [
    { queryKey: ["slack", "signals", name], queryFn: () => getSignals(n), staleTime: 60_000, enabled },
    { queryKey: ["hubspot", "marketing", name], queryFn: () => getMarketing(n), staleTime: 120_000, enabled },
    { queryKey: ["jira", "requests", name], queryFn: () => getRequests(n), staleTime: 120_000, enabled },
    { queryKey: ["gong", "calls", name], queryFn: () => getCalls(n), staleTime: 300_000, enabled },
  ] });
  const settled = [sig, mkt, req, cal].every((x) => !x.isLoading);
  const used = (["sf", sig.data && "slack", mkt.data && "hubspot", req.data && "jira", cal.data && "gong"].filter(Boolean)) as string[];
  const facts = settled ? [
    base,
    sig.data?.length ? `SLACK (recent mentions):\n${sig.data.slice(0, 8).map((s) => `- #${s.channel} ${s.author}: ${s.text.slice(0, 200)}`).join("\n")}` : "",
    mkt.data ? `HUBSPOT: ${mkt.data.total} contacts, ${mkt.data.opens} email opens, ${mkt.data.clicks} clicks. Top: ${mkt.data.contacts.slice(0, 4).map((c) => `${c.name} (${c.opens} opens)`).join(", ")}` : "",
    req.data ? `JIRA: ${req.data.open} to do, ${req.data.doing} in progress, ${req.data.done} done.\n${req.data.items.filter((i) => i.category !== "done").slice(0, 6).map((i) => `- ${i.key} [${i.status}] ${i.summary}`).join("\n")}` : "",
    cal.data?.calls.length ? `GONG: ${cal.data.total} calls.\n${cal.data.calls.slice(0, 3).map((c) => `- ${c.started.slice(0, 10)} ${c.title}: ${(c.brief ?? "").slice(0, 300)} Next: ${c.nextSteps.slice(0, 3).join("; ")}`).join("\n")}` : "",
  ].filter(Boolean).join("\n\n") : "";
  const brief = useQuery({
    queryKey: ["brief", name, used.join()], enabled: settled && !!facts,
    queryFn: () => getClientBrief({ data: { name, facts } }), staleTime: 30 * 60_000, gcTime: 30 * 60_000, retry: false,
  });
  return (
    <div className="border-y bg-card px-4 py-3">
      <div className="mb-2 flex items-center gap-2">
        <Sparkles className="size-3.5 text-primary" />
        <p className="text-[10px] font-semibold uppercase tracking-[0.16em]">What to know</p>
        <span className="flex gap-1">{used.map((t) => <span key={t} data-tone={t} className="size-1.5 rounded-full bg-tone" />)}</span>
        <button onClick={() => brief.refetch()} disabled={brief.isFetching} className="ml-auto inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground disabled:opacity-50">
          <RefreshCw className={cn("size-3", brief.isFetching && "animate-spin")} /> Refresh
        </button>
      </div>
      {brief.error ? <p className="text-sm text-bad">{(brief.error as Error).message}</p>
        : !brief.data ? <div className="space-y-2">{[90, 75, 85, 60, 70].map((w) => <div key={w} className="h-3.5 animate-pulse rounded bg-muted" style={{ width: `${w}%` }} />)}</div>
        : <ol className="space-y-1">{brief.data.lines.map((l, i) => <li key={i} className="flex gap-2 text-sm leading-snug"><span className="font-mono text-xs text-muted-foreground tnum pt-0.5">{i + 1}</span><span>{l}</span></li>)}</ol>}
    </div>
  );
}

export function Client360({ standalone }: { standalone?: boolean | undefined }) {
  const sel = useSelectedClient();
  const q = useQuery({ queryKey: ["c360", sel?.id.SFDC], queryFn: () => getClient360({ data: { id: sel!.id.SFDC } }), enabled: !!sel, staleTime: 120_000 });
  return (
    <WidgetFrame id="client-360" title={sel?.name ?? "Client 360"} tone="here" standalone={standalone}>
      {standalone && <div className="border-b p-3"><ClientPicker /></div>}
      {!sel ? <Empty>Pick a client, or click any account name in another widget.</Empty>
        : q.isLoading ? <Loading /> : q.error ? <ErrorNote error={q.error} /> : (() => {
          const d = q.data!; const open = d.deals.reduce((s, x) => s + x.amount, 0);
          const base = `SALESFORCE: owner ${d.account.owner}; ${d.account.industry ?? ""}; open pipeline ${money(open)}; won ${money(d.wonAmount)}; last activity ${d.account.lastActivity ?? "never"}.
Open deals:\n${d.deals.map((x) => `- ${x.name}: ${money(x.amount)}, ${x.stage}, closes ${x.closeDate}, ${x.contacts} contacts${x.zombie ? ", ZOMBIE (no recent activity)" : ""}${x.drifting ? ", close date pushed repeatedly" : ""}`).join("\n") || "none"}
Recent tasks:\n${d.tasks.map((t) => `- ${t.date} ${t.subject} (${t.status})`).join("\n") || "none"}`;
          return (
            <div className="space-y-px">
              <div className="grid grid-cols-3 gap-4 px-4 py-4">
                <div><p className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">Open pipeline</p><p className="font-display text-4xl tnum">{money(open)}</p></div>
                <div><p className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">Won to date</p><p className="font-display text-4xl tnum">{money(d.wonAmount)}</p></div>
                <div><p className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">Contacts</p><p className="font-display text-4xl tnum">{d.contacts.length}</p></div>
                <p className="col-span-3 text-xs text-muted-foreground">{[d.account.industry, d.account.location, d.account.owner && `Owner ${d.account.owner}`].filter(Boolean).join(" · ")}</p>
              </div>
              <Brief name={d.account.name} base={base} />
              <Section tone="sf" title="Salesforce · Open deals">
                {d.deals.length === 0 ? <p className="text-sm text-muted-foreground">No open deals.</p> : d.deals.map((x) => (
                  <a key={x.id} href={sfLink("Opportunity", x.id)} {...ext} className="-mx-2 flex items-center justify-between gap-2 rounded px-2 py-1 text-sm hover:bg-card">
                    <span className="truncate">{x.name} <span className="text-xs text-muted-foreground">· {x.stage} · {x.contacts} contacts{x.zombie ? " · zombie" : ""}</span></span>
                    <span className="flex items-center gap-1.5 font-mono tnum">{money(x.amount)}<ExternalLink className="size-3 text-muted-foreground" /></span>
                  </a>
                ))}
              </Section>
              <Section tone="sf" title="Salesforce · People">
                <div className="flex flex-wrap gap-1.5">
                  {d.contacts.map((c) => <a key={c.id} href={sfLink("Contact", c.id)} {...ext} title={c.email ?? ""} className="rounded-full border bg-card px-2 py-0.5 text-xs transition-colors hover:border-tone hover:text-tone-ink">{c.name}{c.title ? <span className="text-muted-foreground"> · {c.title}</span> : null}</a>)}
                </div>
              </Section>
              <Section tone="sf" title="Salesforce · Recent activity">
                {d.tasks.length === 0 ? <p className="text-sm text-muted-foreground">No logged activity.</p> : d.tasks.map((t) => (
                  <a key={t.id} href={sfLink("Task", t.id)} {...ext} className="-mx-2 flex items-center gap-2 rounded px-2 py-0.5 text-sm hover:bg-card">
                    <span className="font-mono text-xs text-muted-foreground">{shortDate(t.date)}</span>
                    <span className="min-w-0 flex-1 truncate">{t.subject}{t.who ? <span className="text-muted-foreground"> · {t.who}</span> : null}</span>
                    <ExternalLink className="size-3 shrink-0 text-muted-foreground" />
                  </a>
                ))}
              </Section>
              <div className="flex flex-wrap gap-2 px-4 py-3">
                {LINKS.map((l) => (
                  <a key={l.id} data-tone={SOURCES[l.source].tone} href={`/w/${l.id}?client=${encodeURIComponent(d.account.id)}&name=${encodeURIComponent(d.account.name)}`} {...ext}
                    className="inline-flex items-center gap-1.5 rounded-full border border-tone bg-tone-soft/40 px-3 py-1 text-xs font-medium text-tone-ink hover:bg-tone hover:text-tone-foreground">
                    {l.label}<ExternalLink className="size-3" />
                  </a>
                ))}
              </div>
            </div>
          );
        })()}
    </WidgetFrame>
  );
}
