import { getHotLeads, SF_BASE } from "@/lib/data.functions";
import { useState } from "react";
import { Copy, Check, ExternalLink, Mail } from "lucide-react";
import { HOT_LEAD_SLA_HOURS, slaTimeLeft } from "@/lib/rules";
import { SectionBar } from "./SectionBar";
import { hoursAgo } from "@/lib/format";
import { cn } from "@/lib/utils";

const SLA_CLS = { met: "bg-good/15 text-good", "at-risk": "bg-warn/20 text-foreground", breached: "bg-bad/15 text-bad" };

type Lead = Awaited<ReturnType<typeof getHotLeads>>[number];

function CopyBtn({ text }: { text: string }) {
  const [ok, setOk] = useState(false);
  return (
    <button type="button" aria-label="Copy email" title="Copy email"
      onClick={() => { void navigator.clipboard.writeText(text); setOk(true); setTimeout(() => setOk(false), 1500); }}
      className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground">
      {ok ? <Check className="size-3.5 text-good" /> : <Copy className="size-3.5" />}
    </button>
  );
}

function LeadRow({ l }: { l: Lead }) {
  const left = slaTimeLeft(l.created);
  const due = l.sla === "met" ? null : left > 0 ? `${Math.max(1, Math.round(left))}h left` : `breached ${Math.round(-left)}h ago`;
  return (
    <li className="group flex items-center gap-2 pr-2 text-sm hover:bg-tone-soft/60 focus-within:bg-tone-soft/60">
      <a href={`${SF_BASE}/lightning/r/Lead/${l.id}/view`} target="_blank" rel="noopener noreferrer" className="flex min-w-0 flex-1 items-center gap-3 px-4 py-2 focus-visible:outline-none">
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium">{l.name} <span className="font-normal text-muted-foreground">· {l.company}</span></p>
          <p className="truncate text-xs text-muted-foreground">{l.source} · {l.owner} · {hoursAgo(l.created)} · {l.touches} touches</p>
        </div>
        {due && <span className={cn("shrink-0 whitespace-nowrap font-mono text-[11px] tnum", l.sla === "breached" ? "text-bad" : "text-warn")}>{due}</span>}
        <span className={cn("shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase", SLA_CLS[l.sla])}>{l.sla}</span>
        <ExternalLink className="size-3 shrink-0 text-muted-foreground opacity-0 group-hover:opacity-100" />
      </a>
      {l.sla !== "met" && l.email && (
        <span className="flex shrink-0">
          <a href={`mailto:${l.email}`} aria-label="Email lead" title={`Email ${l.email}`} className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"><Mail className="size-3.5" /></a>
          <CopyBtn text={l.email} />
        </span>
      )}
    </li>
  );
}

export const hotLeadsQuery = { queryKey: ["hotleads"], queryFn: () => getHotLeads(), staleTime: 120_000 };

/** Hot-lead section groups; rendered inside the combined Pipeline & hot leads card. */
export function HotLeadList({ leads }: { leads: Lead[] }) {
  if (!leads.length) return <><SectionBar label={`Hot leads · ${HOT_LEAD_SLA_HOURS}h SLA`} count={0} /><p className="px-4 py-3 text-sm text-muted-foreground">No hot leads in the last 30 days.</p></>;
  return (
    <>
      {(["breached", "at-risk", "met"] as const).map((g) => {
        const rows = leads.filter((l) => l.sla === g);
        if (!rows.length) return null;
        return (
          <div key={g}>
            <SectionBar label={`Hot leads · ${g === "at-risk" ? "At risk" : g === "met" ? "Met" : "Breached"}`} count={rows.length} />
            <ul className="divide-y">{rows.map((l) => <LeadRow key={l.id} l={l} />)}</ul>
          </div>
        );
      })}
    </>
  );
}
