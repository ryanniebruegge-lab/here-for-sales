import { useQuery } from "@tanstack/react-query";
import { SOURCES, type SourceId } from "@/lib/sources";
import { connectionsQuery, Empty, WidgetFrame } from "./WidgetFrame";

export function SourceWidget({ id, source, title, blurb, standalone }: { id: string; source: SourceId; title: string; blurb: string; standalone?: boolean | undefined }) {
  const { data } = useQuery(connectionsQuery);
  const st = data?.find((s) => s.id === source)?.state;
  return (
    <WidgetFrame id={id} title={title} tone={SOURCES[source].tone} standalone={standalone}>
      <Empty>
        <div className="space-y-1">
          <p className="font-display text-lg text-foreground">{st === "connected" ? "Connected" : `${SOURCES[source].name} isn't connected yet`}</p>
          <p>{blurb}</p>
        </div>
      </Empty>
    </WidgetFrame>
  );
}
