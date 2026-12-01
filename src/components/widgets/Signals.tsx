import { useQuery } from "@tanstack/react-query";
import { getSignals } from "@/lib/sources.functions";
import { useSelectedClient } from "@/lib/use-client";
import { Empty, ErrorNote, Loading, WidgetFrame } from "./WidgetFrame";

const when = (d: string) => {
  const h = Math.floor((Date.now() - new Date(d).getTime()) / 3_600_000);
  return h < 1 ? "now" : h < 24 ? `${h}h` : `${Math.floor(h / 24)}d`;
};

export function Signals({ standalone }: { standalone?: boolean | undefined }) {
  const sel = useSelectedClient();
  const q = useQuery({
    queryKey: ["slack", "signals", sel?.name], enabled: !!sel,
    queryFn: () => getSignals({ data: { name: sel!.name } }), staleTime: 60_000,
  });
  return (
    <WidgetFrame id="signals" title="Alerts & signals" tone="slack" standalone={standalone}>
      {!sel ? <Empty>Pick a client to see where they're mentioned in Slack.</Empty>
        : q.isLoading ? <Loading /> : q.error ? <ErrorNote error={q.error} /> : !q.data?.length ? <Empty>No recent Slack mentions of {sel.name}.</Empty> : (
        <ul className="divide-y">
          {q.data.map((s, i) => (
            <li key={i}>
              <a href={s.link || undefined} target="_blank" rel="noreferrer" className="block px-4 py-2.5 hover:bg-tone-soft">
                <div className="flex items-center gap-2 text-[11px]">
                  <span className={s.tier === "client" ? "rounded bg-tone px-1.5 py-0.5 font-medium text-tone-foreground" : "rounded bg-tone-soft px-1.5 py-0.5 font-medium text-tone-ink"}>#{s.channel}</span>
                  {s.tier !== "other" && <span className="text-[10px] uppercase tracking-wider text-tone-ink">{s.tier === "client" ? "Client channel" : "Deal channel"}</span>}
                  <span className="text-muted-foreground">{s.author}</span>
                  <span className="ml-auto tabular-nums text-muted-foreground">{when(s.ts)}</span>
                </div>
                <p className="mt-1 line-clamp-2 text-sm">{s.text}</p>
              </a>
            </li>
          ))}
        </ul>
      )}
    </WidgetFrame>
  );
}
