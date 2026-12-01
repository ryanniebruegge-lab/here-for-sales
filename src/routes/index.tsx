import { createFileRoute } from "@tanstack/react-router";
import { ConnectionStrip } from "@/components/ConnectionStrip";
import { ClientPicker } from "@/components/widgets/Client360";
import { WIDGETS } from "@/components/widgets/registry";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Workspace · HERE for Sales" },
      { name: "description", content: "Sales Meetings, Client 360, Pipeline & hot leads and Deal health on live Salesforce data, with Slack, HubSpot, Jira, Zendesk and Gong widgets, linked over FDC3." },
      { property: "og:title", content: "Workspace · HERE for Sales" },
      { property: "og:description", content: "Ranked sales work from live data, with pop-out widgets linked over FDC3." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "icon", href: "/favicons/here.png", type: "image/png" }],
  }),
  component: Workspace,
});

function Workspace() {
  return (
    <div className="min-h-screen">
      <header className="border-b bg-card/60 backdrop-blur">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center gap-4 px-6 py-4">
          <div className="mr-auto">
            <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-muted-foreground">HERE for Sales</p>
            <h1 className="font-display text-3xl leading-none">Workspace</h1>
          </div>
          <ClientPicker />
        </div>
        <div className="mx-auto max-w-[1600px] px-6 pb-3"><ConnectionStrip /></div>
      </header>
      <main className="mx-auto grid max-w-[1600px] auto-rows-[minmax(22rem,auto)] grid-cols-1 gap-4 p-6 lg:grid-cols-12">
        {Object.entries(WIDGETS).map(([id, w]) => (
          <div key={id} className={`flex min-h-0 [&>section]:flex-1 ${w.span} max-h-[36rem] lg:max-h-[46rem]`}><w.Component /></div>
        ))}
      </main>
    </div>
  );
}
