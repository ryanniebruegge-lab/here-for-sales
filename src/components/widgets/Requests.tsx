import { useQuery } from "@tanstack/react-query";
import { getRequests } from "@/lib/sources.functions";
import { useSelectedClient } from "@/lib/use-client";
import { REQUEST_GROUPS, requestGroup, type RequestGroup } from "@/lib/rules";
import { cn } from "@/lib/utils";
import { SectionBar } from "./SectionBar";
import { Empty, ErrorNote, Loading, WidgetFrame } from "./WidgetFrame";

const ago = (d: string) => { const n = Math.floor((Date.now() - new Date(d).getTime()) / 86_400_000); return n < 1 ? "today" : `${n}d`; };
const DOT = { todo: "bg-muted-foreground/50", doing: "bg-tone", done: "bg-good" };

const LABEL: Record<RequestGroup, string> = { discovery: "Discovery", prioritised: "Prioritised", cancelled: "Cancelled", resolved: "Resolved", closed: "Closed" };
const ACTIVE = new Set<RequestGroup>(["discovery", "prioritised"]);

export function Requests({ standalone }: { standalone?: boolean | undefined }) {
  const sel = useSelectedClient();
  const q = useQuery({
    queryKey: ["jira", "requests", sel?.name], enabled: !!sel,
    queryFn: () => getRequests({ data: { name: sel!.name } }), staleTime: 120_000,
  });
  const d = q.data;
  const groups = REQUEST_GROUPS.map((g) => ({ g, items: (d?.items ?? []).filter((i) => requestGroup(i.status, i.category) === g).sort((a, b) => b.updated.localeCompare(a.updated)) })).filter((x) => x.items.length);
  const n = (g: RequestGroup) => groups.find((x) => x.g === g)?.items.length ?? 0;
  return (
    <WidgetFrame id="requests" title="Product requests" tone="jira" standalone={standalone}>
      {!sel ? <Empty>Pick a client to see their Jira tickets.</Empty>
        : q.isLoading ? <Loading /> : q.error ? <ErrorNote error={q.error} /> : !d?.items.length ? <Empty>No Jira tickets mention {sel.name} in the last year.</Empty> : (
        <div>
          <div className="grid grid-cols-3 border-b">
            {([["Discovery", n("discovery")], ["Prioritised", n("prioritised")], ["Closed out", n("cancelled") + n("resolved") + n("closed")]] as const).map(([l, n]) => (
              <div key={l} className="px-4 py-3"><div className="font-display text-3xl tnum text-tone-ink">{n}</div><div className="text-[11px] uppercase tracking-wider text-muted-foreground">{l}</div></div>
            ))}
          </div>
          <ul>
            {groups.map(({ g, items }) => (
              <li key={g} className={cn(!ACTIVE.has(g) && "opacity-70")}>
                <SectionBar label={LABEL[g]} count={items.length} />
                <ul className="divide-y">
                  {items.map((i) => (
                    <li key={i.key}>
                      <a href={i.url} target="_blank" rel="noreferrer" className="block px-4 py-2.5 hover:bg-tone-soft">
                        <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                          <span className={`size-2 shrink-0 rounded-full ${DOT[i.category]}`} />
                          <span className="font-mono font-medium text-tone-ink">{i.key}</span>
                          <span className="truncate">{i.status}{i.release ? ` · ${i.release}` : ""}</span>
                          <span className="ml-auto shrink-0 tnum">{ago(i.updated)}</span>
                        </div>
                        <p className="mt-1 line-clamp-2 text-sm">{i.summary}</p>
                      </a>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </div>
      )}
    </WidgetFrame>
  );
}
