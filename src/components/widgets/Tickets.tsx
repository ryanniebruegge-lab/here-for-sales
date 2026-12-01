import { useQuery } from "@tanstack/react-query";
import { getTickets } from "@/lib/sources.functions";
import { useSelectedClient } from "@/lib/use-client";
import { Empty, ErrorNote, Loading, WidgetFrame } from "./WidgetFrame";

const ago = (d: string) => { const n = Math.floor((Date.now() - new Date(d).getTime()) / 86_400_000); return n < 1 ? "today" : `${n}d`; };
const DOT: Record<string, string> = { new: "bg-bad", open: "bg-tone", pending: "bg-warn", hold: "bg-muted-foreground/50" };

export function Tickets({ standalone }: { standalone?: boolean | undefined }) {
  const sel = useSelectedClient();
  const q = useQuery({
    queryKey: ["zendesk", "tickets", sel?.name], enabled: !!sel,
    queryFn: () => getTickets({ data: { name: sel!.name } }), staleTime: 120_000,
  });
  const d = q.data;
  return (
    <WidgetFrame id="tickets" title="Support tickets" tone="zendesk" standalone={standalone}>
      {!sel ? <Empty>Pick a client to see their open support tickets.</Empty>
        : q.isLoading ? <Loading /> : q.error ? <ErrorNote error={q.error} /> : !d?.tickets.length ? <Empty>No open Zendesk tickets mention {sel.name}.</Empty> : (
        <div>
          <div className="grid grid-cols-3 border-b">
            {([["New", d.newCount], ["Open", d.open], ["Waiting", d.pending + d.hold]] as const).map(([l, n]) => (
              <div key={l} className="px-4 py-3"><div className="font-display text-3xl tnum text-tone-ink">{n}</div><div className="text-[11px] uppercase tracking-wider text-muted-foreground">{l}</div></div>
            ))}
          </div>
          <ul className="divide-y">
            {d.tickets.map((t) => (
              <li key={t.id}>
                <a href={t.url} target="_blank" rel="noreferrer" className="block px-4 py-2.5 hover:bg-tone-soft">
                  <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                    <span className={`size-2 shrink-0 rounded-full ${DOT[t.status] ?? "bg-muted-foreground/50"}`} />
                    <span className="font-mono font-medium text-tone-ink">#{t.id}</span>
                    <span className="truncate">{t.status}{t.priority ? ` · ${t.priority}` : ""}{t.requester ? ` · ${t.requester}` : ""}</span>
                    <span className="ml-auto shrink-0 tnum">{ago(t.updated)}</span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-sm">{t.subject}</p>
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
    </WidgetFrame>
  );
}
