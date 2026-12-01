import { useQuery } from "@tanstack/react-query";
import { getCalls } from "@/lib/sources.functions";
import { useSelectedClient } from "@/lib/use-client";
import { Empty, ErrorNote, Loading, WidgetFrame } from "./WidgetFrame";

const ago = (d: string) => {
  const days = Math.floor((Date.now() - new Date(d).getTime()) / 86_400_000);
  return days < 1 ? "today" : days === 1 ? "yesterday" : `${days}d ago`;
};

export function Calls({ standalone }: { standalone?: boolean | undefined }) {
  const sel = useSelectedClient();
  const q = useQuery({
    queryKey: ["gong", "calls", sel?.name], enabled: !!sel,
    queryFn: () => getCalls({ data: { name: sel!.name } }), staleTime: 300_000,
  });
  return (
    <WidgetFrame id="calls" title="Calls & follow-ups" tone="gong" standalone={standalone}>
      {!sel ? <Empty>Pick a client to see recent calls and next steps.</Empty>
        : q.isLoading ? <Loading /> : q.error ? <ErrorNote error={q.error} /> : !q.data?.calls.length ? <Empty>No Gong calls with {sel.name} in the last 120 days.</Empty> : (
        <div>
          <div className="flex items-baseline gap-6 border-b px-4 py-3">
            <div><div className="font-display text-3xl tnum text-tone-ink">{q.data.total}</div><div className="text-[11px] uppercase tracking-wider text-muted-foreground">calls</div></div>
            <div><div className="font-display text-3xl tnum text-tone-ink">{q.data.minutes}</div><div className="text-[11px] uppercase tracking-wider text-muted-foreground">minutes</div></div>
            <div><div className="font-display text-3xl text-tone-ink">{ago(q.data.calls[0]!.started)}</div><div className="text-[11px] uppercase tracking-wider text-muted-foreground">last spoke</div></div>
          </div>
          <ul className="divide-y">
            {q.data.calls.map((c) => (
              <li key={c.id}>
                <a href={c.url} target="_blank" rel="noreferrer" className="block px-4 py-3 hover:bg-tone-soft">
                  <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                    <span className="rounded bg-tone-soft shrink-0 whitespace-nowrap px-1.5 py-0.5 font-medium text-tone-ink tnum">{c.minutes} min</span>
                    {c.people.length > 0 && <span className="truncate">{c.people.join(", ")}</span>}
                    <span className="ml-auto shrink-0 whitespace-nowrap tnum">{ago(c.started)}</span>
                  </div>
                  <p className="mt-1 text-sm font-medium">{c.title}</p>
                  {c.brief && <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{c.brief}</p>}
                  {c.nextSteps.length > 0 && (
                    <ul className="mt-2 space-y-1 border-l-2 border-tone pl-2">
                      {c.nextSteps.map((s, i) => <li key={i} className="text-xs"><span className="font-medium text-tone-ink">Next: </span>{s}</li>)}
                    </ul>
                  )}
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
    </WidgetFrame>
  );
}
