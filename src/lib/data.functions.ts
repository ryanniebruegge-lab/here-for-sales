import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { sfQuery, soqlString, salesforceConfigured, verifySalesforce } from "./salesforce.server";
import { hubspotConfigured, verifyHubspot } from "./hubspot.server";
import { slackConfigured, verifySlack } from "./slack.server";
import { jiraConfigured, verifyJira } from "./jira.server";
import { zendeskConfigured, verifyZendesk } from "./zendesk.server";
import { gongConfigured, verifyGong } from "./gong.server";
import {
  BIG_DEAL, HOT_LEAD_SOURCES, daysSince, hotLeadSla, isDrifting, isZombie, rankActions, scoreAction,
  type ActionItem, type SlaState,
} from "./rules";
import type { SourceId } from "./sources";

export interface SourceStatus { id: SourceId; state: "connected" | "error" | "not-connected"; detail?: string }

const CONNECTORS: Record<SourceId, { configured: () => boolean; verify: () => Promise<unknown> }> = {
  salesforce: { configured: salesforceConfigured, verify: verifySalesforce },
  slack: { configured: slackConfigured, verify: verifySlack },
  hubspot: { configured: hubspotConfigured, verify: verifyHubspot },
  jira: { configured: jiraConfigured, verify: verifyJira },
  zendesk: { configured: zendeskConfigured, verify: verifyZendesk },
  gong: { configured: gongConfigured, verify: verifyGong },
};

export const getConnections = createServerFn({ method: "GET" }).handler(async (): Promise<SourceStatus[]> => {
  return Promise.all((Object.keys(CONNECTORS) as SourceId[]).map(async (id) => {
    const connector = CONNECTORS[id];
    if (!connector.configured()) return { id, state: "not-connected" as const };
    try {
      await connector.verify();
      return { id, state: "connected" as const };
    } catch (e) {
      return { id, state: "error" as const, detail: (e as Error).message };
    }
  }));
});

export interface Deal {
  id: string; name: string; amount: number; stage: string; closeDate: string; lastActivity: string | null;
  probability: number; forecast: string | null; owner: string; account: { id: string; name: string } | null;
  pushCount: number; contacts: number; zombie: boolean; drifting: boolean; idleDays: number | null;
}

async function loadDeals(where = ""): Promise<Deal[]> {
  const rows = await sfQuery<any>(
    `SELECT Id, Name, Amount, StageName, CloseDate, LastActivityDate, Probability, ForecastCategoryName, PushCount,
       Owner.Name, AccountId, Account.Name, (SELECT Id FROM OpportunityContactRoles)
     FROM Opportunity WHERE IsClosed = false ${where} ORDER BY Amount DESC NULLS LAST LIMIT 200`,
  );
  return rows.map((r) => ({
    id: r.Id, name: r.Name, amount: r.Amount ?? 0, stage: r.StageName, closeDate: r.CloseDate,
    lastActivity: r.LastActivityDate, probability: r.Probability ?? 0, forecast: r.ForecastCategoryName,
    owner: r.Owner?.Name ?? "—", account: r.AccountId ? { id: r.AccountId, name: r.Account?.Name ?? "" } : null,
    pushCount: r.PushCount ?? 0, contacts: r.OpportunityContactRoles?.records?.length ?? 0,
    zombie: isZombie(r.LastActivityDate), drifting: isDrifting(r.PushCount), idleDays: daysSince(r.LastActivityDate),
  }));
}

export const getPipeline = createServerFn({ method: "GET" }).handler(async () => {
  const deals = await loadDeals();
  const stages = new Map<string, { stage: string; count: number; amount: number }>();
  for (const d of deals) {
    const s = stages.get(d.stage) ?? { stage: d.stage, count: 0, amount: 0 };
    s.count++; s.amount += d.amount; stages.set(d.stage, s);
  }
  return {
    deals,
    stages: [...stages.values()].sort((a, b) => a.stage.localeCompare(b.stage)),
    total: deals.reduce((s, d) => s + d.amount, 0),
    weighted: deals.reduce((s, d) => s + (d.amount * d.probability) / 100, 0),
  };
});

export interface HotLead {
  id: string; name: string; company: string; email: string | null; status: string; source: string;
  created: string; lastActivity: string | null; owner: string; touches: number; sla: SlaState;
}

export async function loadHotLeads(): Promise<HotLead[]> {
  const src = HOT_LEAD_SOURCES.map((s) => `'${soqlString(s)}'`).join(",");
  const rows = await sfQuery<any>(
    `SELECT Id, Name, Company, Email, Status, LeadSource, CreatedDate, LastActivityDate, Owner.Name,
       (SELECT Id, CreatedDate FROM Tasks ORDER BY CreatedDate ASC LIMIT 20)
     FROM Lead WHERE LeadSource IN (${src}) AND CreatedDate = LAST_N_DAYS:30 AND IsConverted = false
     ORDER BY CreatedDate DESC LIMIT 100`,
  );
  return rows.map((r) => {
    const tasks = r.Tasks?.records ?? [];
    return {
      id: r.Id, name: r.Name, company: r.Company, email: r.Email, status: r.Status, source: r.LeadSource,
      created: r.CreatedDate, lastActivity: r.LastActivityDate, owner: r.Owner?.Name ?? "—", touches: tasks.length,
      sla: hotLeadSla(r.CreatedDate, tasks[0]?.CreatedDate ?? null),
    };
  });
}

export const getHotLeads = createServerFn({ method: "GET" }).handler(() => loadHotLeads());

export const searchAccounts = createServerFn({ method: "GET" })
  .inputValidator((i) => z.object({ q: z.string().max(80) }).parse(i))
  .handler(async ({ data }) => {
    const where = data.q.trim()
      ? `WHERE Name LIKE '%${soqlString(data.q.trim())}%'`
      : `WHERE Id IN (SELECT AccountId FROM Opportunity WHERE IsClosed = false)`;
    const rows = await sfQuery<any>(`SELECT Id, Name, Industry FROM Account ${where} ORDER BY Name LIMIT 25`);
    return rows.map((r) => ({ id: r.Id as string, name: r.Name as string, industry: r.Industry as string | null }));
  });

const idSchema = z.object({ id: z.string().regex(/^[a-zA-Z0-9]{15}([a-zA-Z0-9]{3})?$/) });

export const getClient360 = createServerFn({ method: "GET" })
  .inputValidator((i) => idSchema.parse(i))
  .handler(async ({ data }) => {
    const [acct] = await sfQuery<any>(
      `SELECT Id, Name, Industry, Website, BillingCity, BillingCountry, NumberOfEmployees, Owner.Name, LastActivityDate
       FROM Account WHERE Id = '${data.id}'`,
    );
    if (!acct) throw new Error("Account not found");
    const [deals, contacts, tasks, won] = await Promise.all([
      loadDeals(`AND AccountId = '${data.id}'`),
      sfQuery<any>(`SELECT Id, Name, Title, Email, LastActivityDate FROM Contact WHERE AccountId = '${data.id}' ORDER BY LastActivityDate DESC NULLS LAST LIMIT 12`),
      sfQuery<any>(`SELECT Id, Subject, ActivityDate, Status, Owner.Name, Who.Name FROM Task WHERE AccountId = '${data.id}' ORDER BY ActivityDate DESC NULLS LAST LIMIT 8`),
      sfQuery<any>(`SELECT SUM(Amount) s, COUNT(Id) c FROM Opportunity WHERE AccountId = '${data.id}' AND IsWon = true`),
    ]);
    return {
      account: {
        id: acct.Id as string, name: acct.Name as string, industry: acct.Industry as string | null,
        website: acct.Website as string | null, location: [acct.BillingCity, acct.BillingCountry].filter(Boolean).join(", "),
        employees: acct.NumberOfEmployees as number | null, owner: acct.Owner?.Name as string, lastActivity: acct.LastActivityDate as string | null,
      },
      deals,
      contacts: contacts.map((c) => ({ id: c.Id as string, name: c.Name as string, title: c.Title as string | null, email: c.Email as string | null, lastActivity: c.LastActivityDate as string | null })),
      tasks: tasks.map((t) => ({ id: t.Id as string, subject: t.Subject as string, date: t.ActivityDate as string | null, status: t.Status as string, owner: t.Owner?.Name as string, who: t.Who?.Name as string | null })),
      wonAmount: (won[0]?.s as number) ?? 0, wonCount: (won[0]?.c as number) ?? 0,
    };
  });

export interface Meeting { id: string; subject: string; start: string; end: string; owner: string; who: string | null; account: { id: string; name: string } }

export const getMyDay = createServerFn({ method: "GET" }).handler(async () => {
  const [deals, leads, ev] = await Promise.all([loadDeals(), loadHotLeads(), sfQuery<any>(
    `SELECT Id, Subject, StartDateTime, EndDateTime, Owner.Name, Who.Name, Account.Id, Account.Name FROM Event
     WHERE StartDateTime = TODAY AND IsAllDayEvent = false AND AccountId != null ORDER BY StartDateTime LIMIT 60`,
  ).catch((e) => { console.error(e); return [] as any[]; })]);
  // Salesforce stores one Event per attendee; merge copies of the same meeting.
  const byKey = new Map<string, Meeting>();
  for (const e of ev) {
    const key = `${e.Account.Id}|${e.Subject}|${e.StartDateTime}`;
    const owner = e.Owner?.Name ?? "";
    const m = byKey.get(key);
    if (m) { if (owner && !m.owner.includes(owner)) m.owner += `, ${owner}`; if (!m.who && e.Who?.Name) m.who = e.Who.Name; continue; }
    byKey.set(key, { id: e.Id, subject: e.Subject ?? "Meeting", start: e.StartDateTime, end: e.EndDateTime ?? e.StartDateTime,
      owner, who: e.Who?.Name ?? null, account: { id: e.Account.Id, name: e.Account.Name } });
  }
  const meetings = [...byKey.values()];
  const items: ActionItem[] = [];
  for (const l of leads) if (l.sla !== "met" && l.touches === 0)
    items.push({ id: `l-${l.id}`, kind: "hot-lead", title: `${l.name} · ${l.company}`, detail: `${l.source}, no touch yet (${l.owner})`, score: scoreAction("hot-lead") });
  for (const d of deals) {
    const base = { account: d.account ?? undefined, amount: d.amount };
    const closeIn = daysSince(d.closeDate);
    if (closeIn !== null && closeIn >= -14 && closeIn <= 0)
      items.push({ ...base, id: `c-${d.id}`, kind: "closing", title: d.name, detail: `Closes ${d.closeDate} · ${d.stage}`, score: scoreAction("closing", d.amount) });
    if (d.zombie)
      items.push({ ...base, id: `z-${d.id}`, kind: "zombie", title: d.name, detail: d.idleDays === null ? "No activity ever logged" : `${d.idleDays} days without activity`, score: scoreAction("zombie", d.amount) });
    if (d.amount >= BIG_DEAL && d.contacts <= 1)
      items.push({ ...base, id: `s-${d.id}`, kind: "single-thread", title: d.name, detail: d.contacts === 0 ? "No contacts on the deal" : "Only one contact engaged", score: scoreAction("single-thread", d.amount) });
    if (d.drifting)
      items.push({ ...base, id: `d-${d.id}`, kind: "drift", title: d.name, detail: `Close date pushed ${d.pushCount}×`, score: scoreAction("drift", d.amount) });
  }
  return { meetings, actions: rankActions(items).slice(0, 40) };
});

export { SF_BASE } from "./flight";

export const getClientBrief = createServerFn({ method: "POST" })
  .inputValidator((i: { name: string; facts: string }) => {
    if (typeof i?.name !== "string" || typeof i?.facts !== "string") throw new Error("Invalid input");
    return { name: i.name.slice(0, 200), facts: i.facts.slice(0, 12000) };
  })
  .handler(async ({ data }) => {
    const { writeBrief } = await import("./brief.server");
    const { briefLines } = await import("./rules");
    const text = await writeBrief(`Client: ${data.name}\n\n${data.facts}`);
    return { lines: briefLines(text) };
  });
