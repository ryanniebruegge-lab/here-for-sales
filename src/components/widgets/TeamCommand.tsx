import { useQuery } from "@tanstack/react-query";
import { getPipeline, type Deal } from "@/lib/data.functions";
import { money, shortDate } from "@/lib/format";
import { ClientLink } from "./ClientLink";
import { ErrorNote, Loading, WidgetFrame } from "./WidgetFrame";
import { BIG_DEAL } from "@/lib/rules";
import { HotLeadList, hotLeadsQuery } from "./HotLeads";
import { useSelectedClient } from "@/lib/use-client";
import { Empty } from "./WidgetFrame";

export const pipelineQuery = { queryKey: ["pipeline"], queryFn: () => getPipeline(), staleTime: 120_000 };

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div>
      <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-muted-foreground">{label}</p>
      <p className="font-display text-3xl leading-tight text-tone-ink tnum">{value}</p>
      {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
    </div>
  );
}

export function TeamCommand({ standalone }: { standalone?: boolean | undefined }) {
  const q = useQuery(pipelineQuery);
  const h = useQuery(hotLeadsQuery);
  const leads = h.data ?? [];
  const urgent = leads.filter((l) => l.sla !== "met").length;
  return (
    <WidgetFrame id="team-command" title="Pipeline & hot leads" tone="sf" sources={["salesforce"]} standalone={standalone}>
      {q.isLoading ? <Loading /> : q.error ? <ErrorNote error={q.error} /> : (() => {
        const d = q.data!; const max = Math.max(...d.stages.map((s) => s.amount));
        return (
          <div>
          <div className="space-y-5 p-4">
            <div className="grid grid-cols-2 gap-4">
              <Stat label="Open pipeline" value={money(d.total)} sub={`${d.deals.length} deals`} />
              <Stat label="Weighted" value={money(d.weighted)} sub="by probability" />
              <Stat label="Zombies" value={String(d.deals.filter((x) => x.zombie).length)} sub="30+ days idle" />
              <Stat label="Hot leads" value={h.isLoading ? "…" : String(leads.length)} sub={h.isLoading ? "loading" : `${urgent} breached / at risk`} />
            </div>
            <div className="space-y-2">
              {d.stages.map((s) => (
                <div key={s.stage} className="grid grid-cols-[7rem_1fr_3.5rem] items-center gap-3 text-sm">
                  <span className="truncate text-muted-foreground">{s.stage}</span>
                  <div className="h-6 rounded bg-tone-soft">
                    <div className="flex h-full items-center rounded bg-tone px-2 text-[11px] text-tone-foreground tnum" style={{ width: `${Math.max(8, (s.amount / max) * 100)}%` }}>{s.count}</div>
                  </div>
                  <span className="text-right font-mono tnum">{money(s.amount)}</span>
                </div>
              ))}
            </div>
          </div>
          {h.isLoading ? <Loading /> : h.error ? <ErrorNote error={h.error} /> : <HotLeadList leads={leads} />}
          </div>
        );
      })()}
    </WidgetFrame>
  );
}

function Flag({ on, children }: { on: boolean; children: string }) {
  return on ? <span className="rounded bg-tone-soft px-1.5 py-0.5 text-[10px] font-medium text-tone-ink">{children}</span> : null;
}

export function DealHealth({ standalone }: { standalone?: boolean | undefined }) {
  const selected = useSelectedClient();
  const q = useQuery({ ...pipelineQuery, enabled: Boolean(selected) });
  return (
    <WidgetFrame id="deal-health" title="Deal health" tone="sf" standalone={standalone}>
      {!selected ? <Empty>Pick a client to see their deal health.</Empty> : q.isLoading ? <Loading /> : q.error ? <ErrorNote error={q.error} /> : (() => {
        const risky = (q.data?.deals ?? []).filter((x: Deal) => x.account?.id === selected.id.SFDC && (x.zombie || x.drifting || (x.amount >= BIG_DEAL && x.contacts <= 1)));
        if (!risky.length) return <Empty>No flagged deals for {selected.name}.</Empty>;
        return (
          <div>
          <p className="border-b px-4 py-2 text-sm font-medium text-tone-ink">{selected.name}</p>
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-card text-left text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
              <tr><th className="w-1/2 px-4 py-2">Deal</th><th>Flags</th><th className="text-right">Idle</th><th className="px-4 text-right">Amount</th></tr>
            </thead>
            <tbody className="divide-y">
              {risky.map((x) => (
                <tr key={x.id}>
                  <td className="max-w-0 px-4 py-2">
                    <p className="truncate font-medium">{x.name}</p>
                    <p className="truncate text-xs text-muted-foreground"><ClientLink account={x.account} /> · {x.owner} · close {shortDate(x.closeDate)}</p>
                  </td>
                  <td className="space-x-1 whitespace-nowrap">
                    <Flag on={x.zombie}>Zombie</Flag><Flag on={x.drifting}>{`Pushed ${x.pushCount}×`}</Flag>
                    <Flag on={x.amount >= BIG_DEAL && x.contacts <= 1}>Single-thread</Flag>
                  </td>
                  <td className="text-right font-mono text-xs tnum">{x.idleDays === null ? "never" : `${x.idleDays}d`}</td>
                  <td className="px-4 text-right font-mono tnum">{money(x.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        );
      })()}
    </WidgetFrame>
  );
}
