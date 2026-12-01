import type { ComponentType } from "react";
import type { SourceId } from "@/lib/sources";
import { MyDay } from "./MyDay";
import { TeamCommand, DealHealth } from "./TeamCommand";
import { Client360 } from "./Client360";
import { SourceWidget } from "./SourceWidget";
import { Signals } from "./Signals";
import { Marketing } from "./Marketing";
import { Calls } from "./Calls";
import { Requests } from "./Requests";
import { Tickets } from "./Tickets";

type W = { title: string; app: SourceId; favicon: string; Component: ComponentType<{ standalone?: boolean | undefined }>; span: string };

const src = (id: string, source: any, title: string, blurb: string): ComponentType<{ standalone?: boolean | undefined }> =>
  function Src({ standalone }) { return <SourceWidget id={id} source={source} title={title} blurb={blurb} standalone={standalone} />; };

export const WIDGETS: Record<string, W> = {
  "my-day": { title: "Sales Meetings", app: "salesforce", favicon: "salesforce-large.png", Component: MyDay, span: "lg:col-span-4 lg:row-span-2" },
  "client-360": { title: "Client 360", app: "salesforce", favicon: "salesforce-large.png", Component: Client360, span: "lg:col-span-5 lg:row-span-2" },
  "team-command": { title: "Pipeline & hot leads", app: "salesforce", favicon: "salesforce-large.png", Component: TeamCommand, span: "lg:col-span-3 lg:row-span-2" },
  "deal-health": { title: "Deal health", app: "salesforce", favicon: "salesforce-large.png", Component: DealHealth, span: "lg:col-span-6" },
  signals: { title: "Signals", app: "slack", favicon: "slack.png", Component: Signals, span: "lg:col-span-3" },
  marketing: { title: "Marketing engagement", app: "hubspot", favicon: "hubspot.png", Component: Marketing, span: "lg:col-span-3" },
  requests: { title: "Product requests", app: "jira", favicon: "jira.png", Component: Requests, span: "lg:col-span-3" },
  tickets: { title: "Support tickets", app: "zendesk", favicon: "zendesk.svg", Component: Tickets, span: "lg:col-span-3" },
  calls: { title: "Calls", app: "gong", favicon: "gong.png", Component: Calls, span: "lg:col-span-6" },
};

/** Old pop-out ids that now live inside another widget. */
export const WIDGET_ALIASES: Record<string, string> = { "hot-leads": "team-command" };
