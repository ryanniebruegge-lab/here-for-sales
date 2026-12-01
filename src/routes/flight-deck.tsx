import { Link, Outlet, createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { cn } from "@/lib/utils";

/** Role lives in the URL (?role=ad) until real role-based access is wired in. */
export const Route = createFileRoute("/flight-deck")({
  validateSearch: (s) => z.object({ role: z.enum(["sdr", "ad"]).optional() }).parse(s),
  component: FlightShell,
});

function FlightShell() {
  const { role = "sdr" } = Route.useSearch();
  const tab = "rounded-md px-3 py-1.5 text-sm font-medium text-muted-foreground hover:text-foreground";
  return (
    <div className="min-h-screen overflow-x-hidden">
      <header className="border-b bg-card/60 backdrop-blur">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center gap-3 px-4 py-4 sm:px-6">
          <div className="mr-auto min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-muted-foreground">HERE for Sales · {role === "ad" ? "Account director" : "SDR"}</p>
            <h1 className="font-display text-3xl leading-none">Flight Deck</h1>
          </div>
          <nav className="flex flex-wrap gap-1">
            <Link to="/flight-deck" search={{ role }} activeOptions={{ exact: true, includeSearch: false }} className={tab} activeProps={{ className: cn(tab, "bg-muted text-foreground") }}>To-dos</Link>
            {role === "sdr" && <Link to="/flight-deck/outbound" search={{ role }} className={tab} activeProps={{ className: cn(tab, "bg-muted text-foreground") }}>Outbound</Link>}
          </nav>
        </div>
      </header>
      <Outlet />
    </div>
  );
}
