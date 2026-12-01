import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { WidgetFrame, Loading, ErrorNote, Empty } from "@/components/widgets/WidgetFrame";
import { SectionBar } from "@/components/widgets/SectionBar";
import { DraftEditor, NotConnected, Row, Sources, StatusPill, useItemActions } from "@/components/flight/parts";
import { Button } from "@/components/ui/button";
import { getFlightItem, getPerson, getPersonActivity, getSequence } from "@/lib/flight.functions";
import { getClient360 } from "@/lib/data.functions";
import { sfLink, type SourceLink } from "@/lib/flight";
import { money } from "@/lib/format";

export const Route = createFileRoute("/flight-deck/task/$id")({
  head: () => ({
    meta: [
      { title: "To-do · Flight Deck · HERE for Sales" },
      { name: "description", content: "Everything for one to-do: Salesforce overview, activity so far, and the prepared draft or sequence." },
      { property: "og:title", content: "To-do · Flight Deck · HERE for Sales" },
      { property: "og:description", content: "Focused view for one Flight Deck to-do." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
    links: [{ rel: "icon", href: "/favicons/here.png", type: "image/png" }],
  }),
  component: Focused,
});

const sf = (object: string, id: string, label?: string): SourceLink => ({ app: "salesforce", label: label ?? `Salesforce: ${object}`, url: sfLink(object, id) });

function Focused() {
  const { id } = Route.useParams();
  const { role = "sdr" } = Route.useSearch();
  const navigate = useNavigate();
  const actions = useItemActions();
  const item = useQuery({ queryKey: ["flight", "item", id], queryFn: () => getFlightItem({ data: { id } }) });
  const it = item.data;
  const email = it?.person?.email ?? null;
  const sfId = it?.person?.sfId && /^[a-zA-Z0-9]{15,18}$/.test(it.person.sfId) ? it.person.sfId : null;
  const person = useQuery({ queryKey: ["flight", "person", sfId, email], queryFn: () => getPerson({ data: { email, sfId } }), enabled: !!(email || sfId) });
  const accountId = it?.account?.id ?? person.data?.account?.id ?? null;
  const acct = useQuery({ queryKey: ["client360", accountId], queryFn: () => getClient360({ data: { id: accountId! } }), enabled: !!accountId });
  const activity = useQuery({ queryKey: ["flight", "activity", email], queryFn: () => getPersonActivity({ data: { email: email! } }), enabled: !!email });
  const seq = useQuery({ queryKey: ["flight", "seq", email], queryFn: () => getSequence({ data: { email: email! } }), enabled: !!email && !it?.draft });
  const home = () => void navigate({ to: "/flight-deck", search: { role } });
  useEffect(() => { window.scrollTo(0, 0); }, [id]);

  if (item.isLoading) return <Loading />;
  if (item.error) return <ErrorNote error={item.error} />;
  if (!it) return <Empty>This to-do no longer exists.</Empty>;
  const p = person.data;

  const timeline = [
    ...(p?.tasks ?? []).map((t) => ({ at: t.date, text: `${t.subject} · ${t.status}${t.owner ? ` · ${t.owner}` : ""}`, source: sf("Task", t.id, "Salesforce: Task") })),
    ...(activity.data?.hubspot.items ?? []).map((h) => ({ at: h.at, text: h.text, source: { app: "hubspot", label: "HubSpot: Engagement", url: h.url } as SourceLink })),
    ...(activity.data?.gmail.items ?? []).map((g) => ({ at: g.at, text: g.text, source: { app: "gmail", label: "Gmail: Thread", url: g.url } as SourceLink })),
  ].sort((a, b) => String(b.at ?? "").localeCompare(String(a.at ?? "")));

  return (
    <main className="mx-auto max-w-[1600px] space-y-4 px-4 py-6 sm:px-6">
      <div className="min-w-0 space-y-2 rounded-xl border bg-card p-4 shadow-sm">
        <div className="flex min-w-0 flex-wrap items-start gap-2">
          <h2 className="min-w-0 flex-1 break-words font-display text-2xl leading-tight">{it.title}</h2>
          <StatusPill item={it} />
        </div>
        <p className="break-words text-sm text-muted-foreground">{it.reason}</p>
        <Sources sources={it.sources} />
        <div className="flex flex-wrap gap-2 pt-1">
          <Button size="sm" variant="outline" disabled={it.status !== "open" || actions.status.isPending} onClick={() => actions.status.mutate({ id: it.id, status: "done" }, { onSuccess: home })}>Mark done</Button>
          <Button size="sm" variant="ghost" disabled={it.status !== "open"} onClick={() => actions.status.mutate({ id: it.id, status: "dismissed" }, { onSuccess: home })}>Dismiss</Button>
          <Button size="sm" variant="ghost" onClick={home}>Back to to-dos</Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="flex min-w-0 lg:col-span-4 [&>section]:flex-1">
          <WidgetFrame id="flight-overview" title={p?.company ?? it.account?.name ?? "Overview"} tone="sf" popout={false}>
            {person.isLoading ? <Loading /> : person.error ? <ErrorNote error={person.error} /> : !p ? <Empty>No matching Salesforce record.</Empty> : (
              <>
                <SectionBar label={p.object === "Lead" ? "Lead" : "Contact"} count={1} />
                <ul className="divide-y">
                  <Row><p className="font-medium">{p.name}{p.title ? ` · ${p.title}` : ""}</p>
                    <p className="break-words text-xs text-muted-foreground">{[p.email, p.phone].filter(Boolean).join(" · ")}</p>
                    <p className="text-xs text-muted-foreground">Owner {p.owner}{p.accountOwner ? ` · Account owner ${p.accountOwner}` : ""}{p.status ? ` · ${p.status}` : ""}</p>
                    <Sources sources={[sf(p.object, p.id)]} /></Row>
                  <Row><p className="text-xs text-muted-foreground">{[p.industry, p.employees ? `${p.employees.toLocaleString()} employees` : null, p.website].filter(Boolean).join(" · ") || "No company details"}</p>
                    {p.account && <Sources sources={[sf("Account", p.account.id, `Salesforce: Account · ${p.account.name}`)]} />}</Row>
                </ul>
                {acct.data && <>
                  <SectionBar label="Open opportunities" count={acct.data.deals.length} />
                  <ul className="divide-y">{acct.data.deals.slice(0, 6).map((d) => (
                    <Row key={d.id}><div className="flex min-w-0 gap-2"><span className="min-w-0 flex-1 break-words">{d.name}</span><span className="tnum shrink-0">{money(d.amount)}</span></div>
                      <p className="text-xs text-muted-foreground">{d.stage} · closes {d.closeDate}</p><Sources sources={[sf("Opportunity", d.id)]} /></Row>
                  ))}</ul>
                  <SectionBar label="Contacts" count={acct.data.contacts.length} />
                  <ul className="divide-y">{acct.data.contacts.slice(0, 5).map((c) => (
                    <Row key={c.id}><p className="break-words">{c.name}{c.title ? ` · ${c.title}` : ""}</p><Sources sources={[sf("Contact", c.id)]} /></Row>
                  ))}</ul>
                </>}
                {p.services.length > 0 && <>
                  <SectionBar label="Services in use (won)" count={p.services.length} />
                  <ul className="divide-y">{p.services.map((s) => <Row key={s.id}><p className="break-words">{s.name} · {money(s.amount)}</p><Sources sources={[sf("Opportunity", s.id)]} /></Row>)}</ul>
                </>}
              </>
            )}
          </WidgetFrame>
        </div>

        <div className="flex min-w-0 lg:col-span-4 [&>section]:flex-1">
          <WidgetFrame id="flight-activity" title="Activity so far" tone="here" popout={false}>
            {!email && !sfId ? <Empty>No person on this to-do.</Empty> : (person.isLoading || activity.isLoading) ? <Loading /> : (
              <>
                {!timeline.length && <Empty>No activity yet.</Empty>}
                <ul className="divide-y">{timeline.map((t, i) => (
                  <Row key={i}><p className="break-words">{t.text}</p>
                    <p className="text-[10px] text-muted-foreground">{t.at ? new Date(t.at).toLocaleDateString() : "No date"}</p><Sources sources={[t.source]} /></Row>
                ))}</ul>
                {activity.data?.gmail.state === "not-connected" && <NotConnected app="Gmail" what="email threads" />}
                {activity.data?.hubspot.state === "not-connected" && <NotConnected app="HubSpot" what="email engagement" />}
              </>
            )}
          </WidgetFrame>
        </div>

        <div className="flex min-w-0 lg:col-span-4 [&>section]:flex-1">
          {it.draft ? (
            <WidgetFrame id="flight-draft" title="Gmail draft" tone="here" popout={false}>
              {it.status === "open" ? <DraftEditor item={it} onSent={home} /> : <Empty>Sent.</Empty>}
            </WidgetFrame>
          ) : (
            <WidgetFrame id="flight-sequence" title="Amplemarket sequence" tone="here" popout={false}>
              {!email ? <Empty>No email to match a sequence.</Empty> : seq.isLoading ? <Loading /> : seq.data?.state === "not-connected" ? <NotConnected app="Amplemarket" what="sequence detail" /> :
                seq.data?.state === "error" ? <ErrorNote error={new Error(seq.data.detail)} /> : !seq.data?.sequences.length ? <Empty>Not in an Amplemarket sequence.</Empty> : (
                  <ul className="divide-y">{seq.data.sequences.map((s) => (
                    <Row key={s.url + s.name}><p className="font-medium">{s.name}</p>
                      <p className="text-xs text-muted-foreground">{[s.status, s.step ? `step ${s.step}` : null].filter(Boolean).join(" · ")}</p>
                      {s.steps.map((x, i) => <p key={i} className="text-xs">{x.label}{x.when ? ` · ${new Date(x.when).toLocaleDateString()}` : ""}</p>)}
                      <Sources sources={[{ app: "amplemarket", label: "Amplemarket: Sequence", url: s.url }]} /></Row>
                  ))}</ul>
                )}
            </WidgetFrame>
          )}
        </div>
      </div>
    </main>
  );
}
