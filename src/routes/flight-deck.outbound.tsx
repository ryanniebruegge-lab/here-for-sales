import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { WidgetFrame, Loading, ErrorNote, Empty } from "@/components/widgets/WidgetFrame";
import { SectionBar } from "@/components/widgets/SectionBar";
import { NotConnected, Row, Sources } from "@/components/flight/parts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { getOutboundNext, getPerson, saveOutcome } from "@/lib/flight.functions";
import { OUTCOMES, sfLink, type Outcome } from "@/lib/flight";
import { money } from "@/lib/format";

export const Route = createFileRoute("/flight-deck/outbound")({
  head: () => ({
    meta: [
      { title: "Outbound · Flight Deck · HERE for Sales" },
      { name: "description", content: "Work today's Amplemarket prospect list one at a time with Salesforce details, and log outcomes back to Salesforce." },
      { property: "og:title", content: "Outbound · Flight Deck · HERE for Sales" },
      { property: "og:description", content: "One prospect at a time, outcomes saved to Salesforce." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
    links: [{ rel: "icon", href: "/favicons/here.png", type: "image/png" }],
  }),
  component: Outbound,
});

function Outbound() {
  const qc = useQueryClient();
  const next = useQuery({ queryKey: ["flight", "outbound"], queryFn: () => getOutboundNext() });
  const prospect = next.data?.next ?? null;
  const person = useQuery({ queryKey: ["flight", "person", null, prospect?.email], queryFn: () => getPerson({ data: { email: prospect!.email, sfId: null } }), enabled: !!prospect });
  const save = useServerFn(saveOutcome);
  const [outcome, setOutcome] = useState<Outcome | "">("");
  const [notes, setNotes] = useState("");
  const [handoff, setHandoff] = useState(false);
  const [date, setDate] = useState("");
  const [saved, setSaved] = useState<string | null>(null);
  const m = useMutation({
    mutationFn: () => save({ data: { email: prospect!.email, sfId: person.data!.id, object: person.data!.object, name: person.data!.name, outcome: outcome as Outcome, notes, handoff, meetingDate: handoff ? date : null } }),
    onSuccess: (r) => {
      setSaved(`Saved for ${person.data!.name}${r.ad ? ` · handed off to ${r.ad}` : ""}.`);
      setOutcome(""); setNotes(""); setHandoff(false); setDate("");
      void qc.invalidateQueries({ queryKey: ["flight"] });
    },
  });
  const p = person.data;

  return (
    <main className="mx-auto max-w-3xl space-y-4 px-4 py-6 sm:px-6">
      {saved && <p className="rounded-md border bg-card px-4 py-2 text-sm">✓ {saved}</p>}
      <WidgetFrame id="flight-outbound" title={prospect ? prospect.name : "Outbound"} tone="sf" popout={false}
        actions={next.data?.state === "connected" ? <span className="text-xs opacity-80">{next.data.remaining} of {next.data.total} left</span> : null}>
        {next.isLoading ? <Loading /> : next.error ? <ErrorNote error={next.error} /> : next.data?.state === "not-connected" ? <NotConnected app="Amplemarket" what="today's prospect list" /> :
          !prospect ? (
            <Empty><div className="space-y-1"><p className="font-display text-lg text-foreground">All caught up</p><p>Every prospect on today's list has an outcome logged.</p></div></Empty>
          ) : person.isLoading ? <Loading /> : person.error ? <ErrorNote error={person.error} /> : !p ? (
            <Empty>{prospect.email} isn't in Salesforce yet, so an outcome can't be logged.</Empty>
          ) : (
            <>
              <SectionBar label={p.object} count={1} />
              <ul className="divide-y">
                <Row><p className="font-medium">{p.name}{p.title ? ` · ${p.title}` : ""}</p>
                  <p className="break-words text-sm"><a className="underline-offset-2 hover:underline" href={p.phone ? `tel:${p.phone}` : undefined}>{p.phone ?? "No phone"}</a> · <a className="underline-offset-2 hover:underline" href={`mailto:${p.email}`}>{p.email}</a></p>
                  <Sources sources={[{ app: "salesforce", label: `Salesforce: ${p.object}`, url: sfLink(p.object, p.id) }, { app: "amplemarket", label: `Amplemarket: ${prospect.listName}`, url: prospect.url }]} /></Row>
                <Row><p className="font-medium">{p.company ?? prospect.company ?? "Company"}</p>
                  <p className="text-xs text-muted-foreground">{[p.industry, p.employees ? `${p.employees.toLocaleString()} employees` : null, p.type, p.website].filter(Boolean).join(" · ") || "No company details in Salesforce"}</p>
                  {p.account && <Sources sources={[{ app: "salesforce", label: "Salesforce: Account", url: sfLink("Account", p.account.id) }]} />}</Row>
                {p.services.length > 0 && <Row><p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">Services in use</p>
                  {p.services.map((s) => <p key={s.id} className="break-words">{s.name} · {money(s.amount)}</p>)}</Row>}
              </ul>
              <SectionBar label="Log outcome" count={0} />
              <form className="space-y-3 p-4" onSubmit={(e) => { e.preventDefault(); if (outcome) m.mutate(); }}>
                <div className="space-y-1"><Label htmlFor="outcome">Outcome</Label>
                  <Select value={outcome} onValueChange={(v) => setOutcome(v as Outcome)}>
                    <SelectTrigger id="outcome"><SelectValue placeholder="Choose an outcome" /></SelectTrigger>
                    <SelectContent>{OUTCOMES.map((o) => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
                  </Select></div>
                <div className="space-y-1"><Label htmlFor="notes">Notes</Label><Textarea id="notes" rows={4} value={notes} onChange={(e) => setNotes(e.target.value)} /></div>
                <div className="flex items-center gap-2"><Switch id="handoff" checked={handoff} onCheckedChange={setHandoff} /><Label htmlFor="handoff">Hand off to AD</Label></div>
                {handoff && <div className="space-y-1"><Label htmlFor="date">Meeting date</Label><Input id="date" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></div>}
                {m.error && <p className="text-xs text-bad">{(m.error as Error).message}</p>}
                <Button type="submit" disabled={!outcome || (handoff && !date) || m.isPending}>{m.isPending ? "Saving to Salesforce…" : "Save"}</Button>
              </form>
            </>
          )}
      </WidgetFrame>
    </main>
  );
}
