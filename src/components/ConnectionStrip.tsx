import { useQuery } from "@tanstack/react-query";
import { SOURCES } from "@/lib/sources";
import { useFdc3Mode } from "@/lib/use-client";
import { connectionsQuery, StatusDot } from "./widgets/WidgetFrame";

const LABEL = { connected: "Connected", error: "Error", "not-connected": "Not connected" };

export function ConnectionStrip() {
  const { data } = useQuery(connectionsQuery);
  const mode = useFdc3Mode();
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs">
      {Object.entries(SOURCES).map(([id, s]) => {
        const st = data?.find((x) => x.id === id);
        return (
          <span key={id} data-tone={s.tone} title={st?.detail ?? (st ? LABEL[st.state] : "Checking…")}
            className="flex items-center gap-1.5 rounded-full border border-tone/30 bg-tone-soft px-2.5 py-1 text-tone-ink">
            <StatusDot state={st?.state} />{s.name}
          </span>
        );
      })}
      <span className="ml-1 rounded-full border px-2.5 py-1 text-muted-foreground">
        {mode === "openfin" ? "OpenFin · HERE broker" : mode === "fdc3" ? "FDC3 · HERE broker" : mode === "local" ? "Local sync (no broker)" : "Not linked"}
      </span>
    </div>
  );
}
