import { createFileRoute, notFound, redirect } from "@tanstack/react-router";
import { WIDGETS, WIDGET_ALIASES } from "@/components/widgets/registry";
import { SOURCES } from "@/lib/sources";

export const Route = createFileRoute("/w/$widgetId")({
  beforeLoad: ({ params, search }) => {
    const to = WIDGET_ALIASES[params.widgetId];
    if (to) throw redirect({ to: "/w/$widgetId", params: { widgetId: to }, search });
  },
  loader: ({ params }) => {
    const w = WIDGETS[params.widgetId];
    if (!w) throw notFound();
    return { title: w.title, app: SOURCES[w.app].name, favicon: w.favicon };
  },
  head: ({ loaderData }) => {
    const label = loaderData?.title ?? "Widget";
    const app = loaderData?.app ?? "Sales";
    const title = `${label} · HERE for ${app}`;
    const description = `${label} in HERE for ${app} — the HERE view of your live ${app} data, linked to other widgets over FDC3.`;
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary" },
      ],
      links: [{ rel: "icon", href: `/favicons/${loaderData?.favicon ?? "here.png"}`, type: loaderData?.favicon.endsWith(".svg") ? "image/svg+xml" : "image/png" }],
    };
  },
  component: Standalone,
});

function Standalone() {
  const { widgetId } = Route.useParams();
  const widget = WIDGETS[widgetId];
  if (!widget) throw notFound();
  const W = widget.Component;
  return <W standalone />;
}
