import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Bell } from "lucide-react";
import { WidgetFrame, Loading, ErrorNote, Empty } from "@/components/widgets/WidgetFrame";
import { SectionBar } from "@/components/widgets/SectionBar";
import { ItemCard } from "@/components/flight/parts";
import { listFlight, markNotificationRead, syncFlight } from "@/lib/flight.functions";
import { selectOrganization } from "@/lib/fdc3";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/flight-deck/")({
  head: () => ({
    meta: [
      { title: "Flight Deck · HERE for Sales" },
      { name: "description", content: "Your smart to-do list: what needs attention today across Salesforce, HubSpot, Gmail and Amplemarket, with work already prepared." },
      { property: "og:title", content: "Flight Deck · HERE for Sales" },
      { property: "og:description", content: "Today's sales to-dos with reasons, sources and prepared drafts." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
    links: [{ rel: "icon", href: "/favicons/here.png", type: "image/png" }],
  }),
  component: FlightList,
});

const isToday = (iso: string | null) => !!iso && new Date(iso).toDateString() === new Date().toDateString();

function FlightList() {
  const { role = "sdr" } = Route.useSearch();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const sync = useServerFn(syncFlight);
  const read = useServerFn(markNotificationRead);
  const synced = useQuery({ queryKey: ["flight", "sync"], queryFn: async () => { const r = await sync(); await qc.invalidateQueries({ queryKey: ["flight", "list"] }); return r; }, staleTime: 5 * 60_000 });
  const list = useQuery({ queryKey: ["flight", "list", role], queryFn: () => listFlight({ data: { role } }) });
  const items = list.data?.items ?? [];
  const today = items.filter((i) => isToday(i.created_at) || isToday(i.due_at));
  const earlier = items.filter((i) => !today.includes(i));
  const reset = () => { void navigate({ to: "/flight-deck", search: { role } }); };

  return (
    <main className="mx-auto grid max-w-[1600px] grid-cols-1 gap-4 px-4 py-6 sm:px-6 lg:grid-cols-12">
      <div className="flex min-w-0 lg:col-span-8 [&>section]:flex-1">
        <WidgetFrame id="flight-today" title="Today" tone="here" popout={false}
          actions={<span className="text-xs opacity-80">{synced.isFetching ? "Checking your tools…" : `${items.length} open`}</span>}>
          {list.isLoading ? <Loading /> : list.error ? <ErrorNote error={list.error} /> : !items.length ? <Empty>Nothing needs you right now.</Empty> : (
            <>
              <SectionBar label="New today" count={today.length} />
              <ul className="divide-y">{today.map((i) => <ItemCard key={i.id} item={i} onDone={reset} />)}</ul>
              {earlier.length > 0 && <><SectionBar label="Still open" count={earlier.length} /><ul className="divide-y">{earlier.map((i) => <ItemCard key={i.id} item={i} onDone={reset} />)}</ul></>}
            </>
          )}
          {synced.data?.errors.length ? <p className="border-t px-4 py-2 text-xs text-muted-foreground">Some sources didn't respond: {synced.data.errors.join(" · ")}</p> : null}
        </WidgetFrame>
      </div>
      <div className="flex min-w-0 lg:col-span-4 [&>section]:flex-1">
        <WidgetFrame id="flight-notifications" title="Notifications" tone="here" popout={false} actions={<Bell className="size-4 opacity-80" />}>
          {!list.data?.notifications.length ? <Empty>No notifications yet.</Empty> : (
            <ul className="divide-y">
              {list.data.notifications.map((n) => {
                const item = items.find((i) => i.id === n.item_id);
                return (
                  <li key={n.id}>
                    <button type="button" disabled={!n.item_id || n.kind === "sent"}
                      onClick={() => {
                        void read({ data: { id: n.id } });
                        if (item?.account) selectOrganization(item.account);
                        if (n.item_id) void navigate({ to: "/flight-deck/task/$id", params: { id: n.item_id }, search: { role } });
                      }}
                      className={cn("block w-full min-w-0 px-4 py-2.5 text-left text-sm hover:bg-muted/50", !n.read && "bg-tone-soft/60")}>
                      <span className="block break-words font-medium">{n.kind === "sent" ? "✓ " : ""}{n.title}</span>
                      <span className="block break-words text-xs text-muted-foreground">{n.body}</span>
                      <span className="text-[10px] text-muted-foreground">{new Date(n.created_at).toLocaleString()}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </WidgetFrame>
      </div>
    </main>
  );
}
