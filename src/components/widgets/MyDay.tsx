import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Flame, Ghost, CalendarClock, Users, MoveRight } from "lucide-react";
import { getMyDay, type Meeting } from "@/lib/data.functions";
import { meetingState, type ActionKind } from "@/lib/rules";
import { money } from "@/lib/format";
import { selectOrganization } from "@/lib/fdc3";
import { useSelectedClient } from "@/lib/use-client";
import { cn } from "@/lib/utils";
import { ErrorNote, Loading, WidgetFrame } from "./WidgetFrame";
import { SectionBar } from "./SectionBar";

const KIND: Record<ActionKind, { label: string; icon: typeof Flame; cls: string }> = {
  "hot-lead": { label: "Hot lead", icon: Flame, cls: "text-bad" },
  closing: { label: "Closing soon", icon: CalendarClock, cls: "text-warn" },
  zombie: { label: "Zombie deal", icon: Ghost, cls: "text-muted-foreground" },
  "single-thread": { label: "Single-threaded", icon: Users, cls: "text-tone" },
  drift: { label: "Date drift", icon: MoveRight, cls: "text-warn" },
};

const rowCls = (active: boolean) => cn(
  "flex w-full items-start gap-3 border-l-2 border-transparent px-4 py-2.5 text-left transition-colors enabled:hover:bg-muted/60 focus-visible:bg-muted focus-visible:outline-none",
  active && "border-l-primary bg-accent",
);

function useNow() {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => { setNow(Date.now()); const t = setInterval(() => setNow(Date.now()), 60_000); return () => clearInterval(t); }, []);
  return now;
}

function Meetings({ items, selId }: { items: Meeting[]; selId?: string | undefined }) {
  const now = useNow();
  const time = (d: string) => new Date(d).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false });
  const next = now === null ? -1 : items.findIndex((m) => meetingState(m.start, m.end, now) !== "done");
  if (!items.length) return <p className="px-4 py-3 text-sm text-muted-foreground">No client meetings today.</p>;
  return (
    <ol className="divide-y">
      {items.map((m, i) => {
        const st = now === null ? "upcoming" : meetingState(m.start, m.end, now);
        const mins = now === null ? 0 : Math.round((new Date(m.start).getTime() - now) / 60_000);
        const chip = st === "done" ? "done" : st === "now" ? "now" : mins < 60 ? `in ${mins} min` : `in ${Math.floor(mins / 60)}h ${mins % 60}m`;
        return (
          <li key={m.id}>
            <button type="button" aria-pressed={selId === m.account.id} onClick={() => selectOrganization(m.account)}
              className={cn(rowCls(selId === m.account.id), st === "done" && "opacity-55", i === next && selId !== m.account.id && "bg-tone-soft/50")}>
              <span className="w-12 shrink-0 font-display text-xl leading-none tnum">{time(m.start)}</span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{m.subject}</p>
                <p className="truncate text-xs text-muted-foreground">
                  <span className="font-medium text-foreground">{m.account.name}</span>
                  {m.who ? ` · ${m.who}` : ""}{m.owner ? ` · ${m.owner}` : ""}
                </p>
              </div>
              <span className={cn("shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-medium",
                st === "now" ? "bg-good text-primary-foreground" : st === "soon" ? "bg-warn/20 text-foreground" : st === "done" ? "text-muted-foreground" : "bg-muted text-muted-foreground")}>{chip}</span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

export function MyDay({ standalone }: { standalone?: boolean | undefined }) {
  const sel = useSelectedClient();
  const q = useQuery({ queryKey: ["myday"], queryFn: () => getMyDay(), staleTime: 120_000 });
  const today = new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
  const selId = sel?.id.SFDC;
  return (
    <WidgetFrame id="my-day" title="Sales Meetings" tone="here" sources={["salesforce"]} standalone={standalone}>
      {q.isLoading ? <Loading /> : q.error ? <ErrorNote error={q.error} /> : (
        <div>
          <div className="flex items-baseline gap-6 px-4 py-3">
            <span className="flex items-baseline gap-2"><span className="font-display text-4xl leading-none tnum">{q.data!.meetings.length}</span><span className="text-xs text-muted-foreground">meetings today</span></span>
            <span className="flex items-baseline gap-2"><span className="font-display text-4xl leading-none tnum">{q.data!.actions.length}</span><span className="text-xs text-muted-foreground">actions</span></span>
            <span className="ml-auto text-xs text-muted-foreground">{today}</span>
          </div>
          <SectionBar label="Client meetings today" count={q.data!.meetings.length} />
          <Meetings items={q.data!.meetings} selId={selId} />
          <SectionBar label="Key actions · highest impact first" count={q.data!.actions.length} />
          <ol className="divide-y">
            {q.data!.actions.map((a, i) => {
              const k = KIND[a.kind]; const Icon = k.icon; const active = !!a.account && selId === a.account.id;
              return (
                <li key={a.id}>
                  <button type="button" disabled={!a.account} aria-pressed={active} onClick={() => a.account && selectOrganization(a.account)} className={rowCls(active)}>
                    <span className="w-5 pt-0.5 text-right font-mono text-xs text-muted-foreground tnum">{i + 1}</span>
                    <Icon className={`mt-0.5 size-4 shrink-0 ${k.cls}`} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{a.title}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {a.account && <><span className="font-medium text-foreground">{a.account.name}</span> · </>}
                        <span className={k.cls}>{k.label}</span> · {a.detail}
                      </p>
                    </div>
                    {a.amount ? <span className="font-mono text-sm tnum">{money(a.amount)}</span> : null}
                  </button>
                </li>
              );
            })}
          </ol>
        </div>
      )}
    </WidgetFrame>
  );
}
