import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { sfCreate, sfQuery, sfUpdate, soqlString } from "./salesforce.server";
import { hsPath, hsPost, hsGet, hubspotConfigured } from "./hubspot.server";
import { loadHotLeads } from "./data.functions";
import {
  OUTCOMES, canSend, engagementText, gmailThreadLink, handoffTitle, hsContactLink, isValidItem, itemId, nextProspect, sfLink,
  type FlightItem, type Role, type SourceLink,
} from "./flight";

const roleSchema = z.object({ role: z.enum(["sdr", "ad"]) });
const sfId = z.string().regex(/^[a-zA-Z0-9]{15}([a-zA-Z0-9]{3})?$/);
const emailSchema = z.object({ email: z.string().email().max(200) });

async function db() { return (await import("./flight-db.server")).flightDb(); }

let portalCache: Promise<string> | null = null;
async function portalId(): Promise<string> {
  portalCache ??= (async () => {
    const j = await hsGet<{ portalId?: number }>("/account-info/v3/details").catch((): { portalId?: number } => ({}));
    if (!j.portalId) { portalCache = null; return ""; }
    return String(j.portalId);
  })();
  return portalCache;
}

type NewItem = Omit<FlightItem, "status" | "created_at">;

async function upsertNew(items: NewItem[]): Promise<number> {
  const valid = items.filter(isValidItem);
  if (!valid.length) return 0;
  const store = await db();
  const created = await store.upsertItems(valid);
  if (created.length) {
    await store.addNotifications(created.map((c) => ({ item_id: c.id, role: c.role, kind: c.kind, title: c.title, body: c.reason })));
  }
  return created.length;
}

/** Salesforce people by email: contacts first, then unconverted leads. */
async function sfPeopleByEmail(emails: string[]) {
  const out = new Map<string, { id: string; object: "Contact" | "Lead"; account: { id: string; name: string } | null; owner: string }>();
  if (!emails.length) return out;
  const list = emails.map((e) => `'${soqlString(e)}'`).join(",");
  const [contacts, leads] = await Promise.all([
    sfQuery<any>(`SELECT Id, Email, AccountId, Account.Name, Owner.Name FROM Contact WHERE Email IN (${list}) LIMIT 200`).catch(() => []),
    sfQuery<any>(`SELECT Id, Email, Owner.Name FROM Lead WHERE Email IN (${list}) AND IsConverted = false LIMIT 200`).catch(() => []),
  ]);
  for (const l of leads) out.set(l.Email.toLowerCase(), { id: l.Id, object: "Lead", account: null, owner: l.Owner?.Name ?? "" });
  for (const c of contacts) out.set(c.Email.toLowerCase(), { id: c.Id, object: "Contact", account: c.AccountId ? { id: c.AccountId, name: c.Account?.Name ?? "" } : null, owner: c.Owner?.Name ?? "" });
  return out;
}

async function engagementItems(): Promise<NewItem[]> {
  if (!hubspotConfigured()) return [];
  const since = String(Date.now() - 48 * 3_600_000);
  const props = ["firstname", "lastname", "email", "company", "hs_email_last_email_name", "hs_email_last_open_date", "hs_email_last_click_date", "hs_analytics_last_url"];
  const r = await hsPost<any>(hsPath("contacts", "/search"), {
    filterGroups: [
      { filters: [{ propertyName: "hs_email_last_click_date", operator: "GTE", value: since }] },
      { filters: [{ propertyName: "hs_email_last_open_date", operator: "GTE", value: since }] },
    ],
    properties: props, sorts: [{ propertyName: "hs_email_last_open_date", direction: "DESCENDING" }], limit: 25,
  });
  const rows: any[] = r.results ?? [];
  const [portal, people] = await Promise.all([portalId(), sfPeopleByEmail(rows.map((c) => c.properties?.email).filter(Boolean))]);
  return rows.flatMap((c): NewItem[] => {
    const p = c.properties ?? {};
    const name = [p.firstname, p.lastname].filter(Boolean).join(" ") || p.email || "A contact";
    const click = p.hs_email_last_click_date && Number(new Date(p.hs_email_last_click_date)) >= Number(since);
    const at = click ? p.hs_email_last_click_date : p.hs_email_last_open_date;
    if (!at) return [];
    const content = click ? (p.hs_analytics_last_url ?? p.hs_email_last_email_name ?? null) : (p.hs_email_last_email_name ?? null);
    const sf = p.email ? people.get(String(p.email).toLowerCase()) : undefined;
    const sources: SourceLink[] = [];
    if (sf) sources.push({ app: "salesforce", label: `Salesforce: ${sf.object}`, url: sfLink(sf.object, sf.id) });
    if (portal) sources.push({ app: "hubspot", label: `HubSpot: Email ${click ? "click" : "open"}`, url: hsContactLink(portal, c.id) });
    return [{
      id: itemId.engagement(c.id, at), role: "any", kind: "engagement",
      title: `Follow up with ${name}${sf?.account ? ` · ${sf.account.name}` : p.company ? ` · ${p.company}` : ""}`,
      reason: `${engagementText(name, click ? "click" : "open", content)} ${relTime(at)}.`,
      sources, account: sf?.account ?? null, person: { name, email: p.email ?? null, sfId: sf?.id ?? null, hsId: c.id },
      draft: null, meta: { sfObject: sf?.object ?? null, content, company: p.company ?? null, engagedAt: at }, due_at: null,
    }];
  });
}

function relTime(iso: string) {
  const h = Math.round((Date.now() - new Date(iso).getTime()) / 3_600_000);
  return h < 1 ? "just now" : h < 24 ? `${h}h ago` : `${Math.round(h / 24)}d ago`;
}

async function hotLeadItems(): Promise<NewItem[]> {
  const leads = await loadHotLeads();
  return leads.filter((l) => l.touches === 0 && l.sla !== "met").slice(0, 15).map((l) => ({
    id: itemId.hotLead(l.id), role: "sdr" as const, kind: "hot-lead" as const,
    title: `First touch: ${l.name} · ${l.company}`,
    reason: `${l.source} with no touch yet — 24h first-touch SLA is ${l.sla === "breached" ? "breached" : "at risk"}.`,
    sources: [{ app: "salesforce" as const, label: "Salesforce: Lead", url: sfLink("Lead", l.id) }],
    account: null, person: { name: l.name, email: l.email, sfId: l.id }, draft: null,
    meta: { sfObject: "Lead", company: l.company }, due_at: null,
  }));
}

async function replyItems(): Promise<NewItem[]> {
  const { gmail, gmailConnected, hdr, meta, rawEmail } = await import("./gmail.server");
  if (!gmailConnected()) return [];
  const list = await gmail<any>(`/users/me/messages?maxResults=10&q=${encodeURIComponent("in:inbox newer_than:3d subject:re -from:me")}`);
  const ids: string[] = (list.messages ?? []).map((m: any) => m.id);
  if (!ids.length) return [];
  const store = await db();
  const known = await store.existingItemIds((list.messages ?? []).map((m: any) => itemId.reply(m.threadId)));
  const fresh = (list.messages ?? []).filter((m: any) => !known.has(itemId.reply(m.threadId))).slice(0, 5);
  const msgs = await Promise.all(fresh.map((m: any) => meta(m.id)));
  const emails = msgs.map((m) => (hdr(m, "From").match(/<([^>]+)>/)?.[1] ?? hdr(m, "From")).trim().toLowerCase());
  const people = await sfPeopleByEmail(emails.filter((e) => e.includes("@")));
  const { draftReply } = await import("./draft.server");
  const out: NewItem[] = [];
  for (const [i, m] of msgs.entries()) {
    const from = hdr(m, "From"), email = emails[i]!, subject = hdr(m, "Subject");
    const sf = people.get(email);
    if (!sf) continue; // only prospects we know in Salesforce
    const name = from.replace(/<[^>]+>/, "").replace(/"/g, "").trim() || email;
    const body = await draftReply({ from, subject, snippet: m.snippet ?? "" }).catch(() => "");
    if (!body) continue;
    const reSubject = /^re:/i.test(subject) ? subject : `Re: ${subject}`;
    const d = await gmail<any>("/users/me/drafts", { method: "POST", body: { message: { threadId: m.threadId, raw: rawEmail(email, reSubject, body, hdr(m, "Message-ID")) } } });
    out.push({
      id: itemId.reply(m.threadId), role: "any", kind: "reply",
      title: `Reply to ${name}${sf.account ? ` · ${sf.account.name}` : ""}`,
      reason: `${name} replied: “${String(m.snippet ?? "").slice(0, 90)}” — a reply is drafted in Gmail.`,
      sources: [
        { app: "gmail", label: "Gmail: Thread", url: gmailThreadLink(m.threadId) },
        { app: "salesforce", label: `Salesforce: ${sf.object}`, url: sfLink(sf.object, sf.id) },
      ],
      account: sf.account, person: { name, email, sfId: sf.id },
      draft: { to: email, subject: reSubject, body, gmailDraftId: d.id ?? null, threadId: m.threadId },
      meta: { sfObject: sf.object }, due_at: null,
    });
  }
  return out;
}

/** Watches connected tools and adds new to-dos (existing ones keep their status). */
export const syncFlight = createServerFn({ method: "POST" }).handler(async () => {
  const errors: string[] = [];
  const batches = await Promise.all([
    engagementItems().catch((e) => { errors.push(`HubSpot: ${(e as Error).message}`); return []; }),
    hotLeadItems().catch((e) => { errors.push(`Salesforce: ${(e as Error).message}`); return []; }),
    replyItems().catch((e) => { errors.push(`Gmail: ${(e as Error).message}`); return []; }),
  ]);
  const created = await upsertNew(batches.flat());
  return { created, errors };
});

const forRole = (role: Role) => `role.eq.any,role.eq.${role}`;

export const listFlight = createServerFn({ method: "GET" })
  .inputValidator((i) => roleSchema.parse(i))
  .handler(async ({ data }) => {
    const store = await db();
    const [items, notifications] = await Promise.all([
      store.listItems(data.role),
      store.listNotifications(data.role),
    ]);
    return { items, notifications };
  });

export const getFlightItem = createServerFn({ method: "GET" })
  .inputValidator((i) => z.object({ id: z.string().min(1).max(200) }).parse(i))
  .handler(async ({ data }) => {
    return (await db()).getItem(data.id);
  });

export const setItemStatus = createServerFn({ method: "POST" })
  .inputValidator((i) => z.object({ id: z.string().min(1).max(200), status: z.enum(["done", "dismissed"]) }).parse(i))
  .handler(async ({ data }) => {
    await (await db()).updateItem(data.id, { status: data.status });
    return { ok: true };
  });

export const markNotificationRead = createServerFn({ method: "POST" })
  .inputValidator((i) => z.object({ id: z.string().uuid() }).parse(i))
  .handler(async ({ data }) => {
    await (await db()).markNotificationRead(data.id);
    return { ok: true };
  });

/** Sends a drafted email. Requires approved: true, which only the confirm dialog sets. */
export const sendDraft = createServerFn({ method: "POST" })
  .inputValidator((i) => z.object({ id: z.string().min(1).max(200), approved: z.literal(true), subject: z.string().min(1).max(300), body: z.string().min(1).max(8000) }).parse(i))
  .handler(async ({ data }) => {
    const store = await db();
    const item = await store.getItem(data.id);
    if (!item || !item.draft) throw new Error("No draft on this to-do");
    if (!canSend(item, data.approved)) throw new Error("This to-do can't be sent");
    const { gmail, rawEmail } = await import("./gmail.server");
    const raw = rawEmail(item.draft.to, data.subject, data.body);
    if (item.draft.gmailDraftId) {
      await gmail(`/users/me/drafts/${item.draft.gmailDraftId}`, { method: "PUT", body: { id: item.draft.gmailDraftId, message: { threadId: item.draft.threadId ?? undefined, raw } } });
      await gmail("/users/me/drafts/send", { method: "POST", body: { id: item.draft.gmailDraftId } });
    } else {
      await gmail("/users/me/messages/send", { method: "POST", body: { raw, threadId: item.draft.threadId ?? undefined } });
    }
    await store.updateItem(data.id, { status: "done", draft: { ...item.draft, subject: data.subject, body: data.body } });
    await store.addNotifications([{ item_id: data.id, role: item.role, kind: "sent", title: `Sent to ${item.person?.name ?? item.draft.to}`, body: data.subject }]);
    return { ok: true };
  });

/** Salesforce person (contact or lead) by email or id, with company and recent activity. */
export const getPerson = createServerFn({ method: "GET" })
  .inputValidator((i) => z.object({ email: z.string().max(200).nullable(), sfId: sfId.nullable() }).parse(i))
  .handler(async ({ data }) => {
    const where = data.sfId ? `Id = '${data.sfId}'` : data.email ? `Email = '${soqlString(data.email)}'` : null;
    if (!where) return null;
    const [c] = await sfQuery<any>(`SELECT Id, Name, Title, Phone, MobilePhone, Email, Owner.Name, AccountId, Account.Name, Account.Industry, Account.NumberOfEmployees, Account.Website, Account.Type, Account.Owner.Name, Account.OwnerId FROM Contact WHERE ${where} LIMIT 1`).catch(() => []);
    let person: any;
    if (c) {
      person = { object: "Contact", id: c.Id, name: c.Name, title: c.Title, phone: c.Phone ?? c.MobilePhone, email: c.Email, owner: c.Owner?.Name,
        account: c.AccountId ? { id: c.AccountId, name: c.Account?.Name } : null, company: c.Account?.Name ?? null,
        industry: c.Account?.Industry ?? null, employees: c.Account?.NumberOfEmployees ?? null, website: c.Account?.Website ?? null, type: c.Account?.Type ?? null,
        accountOwner: c.Account?.Owner?.Name ?? null, status: null };
    } else {
      const [l] = await sfQuery<any>(`SELECT Id, Name, Title, Phone, MobilePhone, Email, Company, Industry, NumberOfEmployees, Website, Status, LeadSource, Owner.Name FROM Lead WHERE ${where} AND IsConverted = false LIMIT 1`);
      if (!l) return null;
      person = { object: "Lead", id: l.Id, name: l.Name, title: l.Title, phone: l.Phone ?? l.MobilePhone, email: l.Email, owner: l.Owner?.Name,
        account: null, company: l.Company, industry: l.Industry, employees: l.NumberOfEmployees, website: l.Website, type: l.LeadSource, accountOwner: null, status: l.Status };
    }
    const [tasks, won] = await Promise.all([
      sfQuery<any>(`SELECT Id, Subject, ActivityDate, Status, Owner.Name FROM Task WHERE WhoId = '${person.id}' ORDER BY ActivityDate DESC NULLS LAST LIMIT 10`).catch(() => []),
      person.account ? sfQuery<any>(`SELECT Id, Name, Amount, CloseDate FROM Opportunity WHERE AccountId = '${person.account.id}' AND IsWon = true ORDER BY CloseDate DESC LIMIT 8`).catch(() => []) : Promise.resolve([]),
    ]);
    return {
      ...person as { object: "Contact" | "Lead"; id: string; name: string; title: string | null; phone: string | null; email: string | null; owner: string; account: { id: string; name: string } | null; company: string | null; industry: string | null; employees: number | null; website: string | null; type: string | null; accountOwner: string | null; status: string | null },
      tasks: tasks.map((t) => ({ id: t.Id as string, subject: (t.Subject ?? "Task") as string, date: t.ActivityDate as string | null, status: t.Status as string, owner: t.Owner?.Name as string })),
      services: won.map((o) => ({ id: o.Id as string, name: o.Name as string, amount: (o.Amount ?? 0) as number, closeDate: o.CloseDate as string })),
    };
  });

/** HubSpot engagement + Gmail threads for one person. */
export const getPersonActivity = createServerFn({ method: "GET" })
  .inputValidator((i) => emailSchema.parse(i))
  .handler(async ({ data }) => {
    const hubspot = await (async () => {
      if (!hubspotConfigured()) return { state: "not-connected" as const, items: [] };
      const r = await hsPost<any>(hsPath("contacts", "/search"), {
        filterGroups: [{ filters: [{ propertyName: "email", operator: "EQ", value: data.email }] }],
        properties: ["hs_email_last_email_name", "hs_email_last_open_date", "hs_email_last_click_date", "hs_analytics_last_url", "hs_email_open", "hs_email_click"], limit: 1,
      });
      const c = r.results?.[0];
      if (!c) return { state: "connected" as const, items: [] };
      const p = c.properties ?? {}, url = hsContactLink(await portalId(), c.id);
      const items = [
        p.hs_email_last_click_date && { at: p.hs_email_last_click_date, text: `Clicked ${p.hs_analytics_last_url ?? p.hs_email_last_email_name ?? "a tracked link"}`, url },
        p.hs_email_last_open_date && { at: p.hs_email_last_open_date, text: `Opened ${p.hs_email_last_email_name ?? "a marketing email"} · ${p.hs_email_open ?? 0} opens, ${p.hs_email_click ?? 0} clicks total`, url },
      ].filter(Boolean) as { at: string; text: string; url: string }[];
      return { state: "connected" as const, items };
    })().catch((e) => ({ state: "error" as const, items: [], detail: (e as Error).message }));
    const gmailRes = await (async () => {
      const { gmail, gmailConnected, hdr, meta } = await import("./gmail.server");
      if (!gmailConnected()) return { state: "not-connected" as const, items: [] };
      const list = await gmail<any>(`/users/me/messages?maxResults=6&q=${encodeURIComponent(`from:${data.email} OR to:${data.email}`)}`);
      const msgs = await Promise.all((list.messages ?? []).map((m: any) => meta(m.id)));
      return { state: "connected" as const, items: msgs.map((m) => ({ at: new Date(hdr(m, "Date") || Number(m.internalDate)).toISOString(), text: `${hdr(m, "From").toLowerCase().includes(data.email.toLowerCase()) ? "From them" : "From you"}: ${hdr(m, "Subject") || "(no subject)"}`, url: gmailThreadLink(m.threadId) })) };
    })().catch((e) => ({ state: "error" as const, items: [], detail: (e as Error).message }));
    return { hubspot, gmail: gmailRes };
  });

export const getSequence = createServerFn({ method: "GET" })
  .inputValidator((i) => emailSchema.parse(i))
  .handler(async ({ data }) => {
    const { amplemarketConnected, sequenceFor } = await import("./amplemarket.server");
    if (!amplemarketConnected()) return { state: "not-connected" as const, sequences: [] };
    try { return { state: "connected" as const, sequences: await sequenceFor(data.email) }; }
    catch (e) { return { state: "error" as const, sequences: [], detail: (e as Error).message }; }
  });

export const getOutboundNext = createServerFn({ method: "GET" }).handler(async () => {
  const { amplemarketConnected, todaysProspects } = await import("./amplemarket.server");
  if (!amplemarketConnected()) return { state: "not-connected" as const, next: null, remaining: 0, total: 0 };
  const [list, logged] = await Promise.all([
    todaysProspects(),
    (await db()).outboundEmails(new Date().toISOString().slice(0, 10)),
  ]);
  const { next, remaining } = nextProspect(list, logged);
  return { state: "connected" as const, next, remaining, total: list.length };
});

export const saveOutcome = createServerFn({ method: "POST" })
  .inputValidator((i) => z.object({
    email: z.string().email().max(200), sfId, object: z.enum(["Contact", "Lead"]), name: z.string().max(200),
    outcome: z.enum(OUTCOMES), notes: z.string().max(4000), handoff: z.boolean(),
    meetingDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  }).refine((v) => !v.handoff || !!v.meetingDate, { message: "Pick a meeting date for the handoff" }).parse(i))
  .handler(async ({ data }) => {
    const today = new Date().toISOString().slice(0, 10);
    const task = await sfCreate("Task", { WhoId: data.sfId, Subject: `Outbound call: ${data.outcome}`, Status: "Completed", ActivityDate: today, Description: data.notes || undefined });
    let statusUpdated = false;
    if (data.object === "Lead") {
      await sfUpdate("Lead", data.sfId, { Status: "Working - Contacted" }).then(() => { statusUpdated = true; }).catch((e) => console.error("Lead status not updated", e));
    }
    const store = await db();
    await store.upsertOutbound({ email: data.email.toLowerCase(), day: today, outcome: data.outcome, notes: data.notes, handoff: data.handoff, sf_task_id: task.id });
    let ad: string | null = null;
    if (data.handoff && data.meetingDate) {
      const [p] = data.object === "Contact"
        ? await sfQuery<any>(`SELECT AccountId, Account.Name, Account.Owner.Name FROM Contact WHERE Id = '${data.sfId}'`)
        : await sfQuery<any>(`SELECT Company, Owner.Name, Owner.Manager.Name FROM Lead WHERE Id = '${data.sfId}'`);
      const account = data.object === "Contact" && p?.AccountId ? { id: p.AccountId as string, name: p.Account?.Name as string } : null;
      ad = (data.object === "Contact" ? p?.Account?.Owner?.Name : p?.Owner?.Manager?.Name ?? p?.Owner?.Name) ?? null;
      const company = account?.name ?? p?.Company ?? "";
      await upsertNew([{
        id: itemId.handoff(data.sfId, data.meetingDate), role: "ad", kind: "handoff",
        title: `${handoffTitle(data.meetingDate)} · ${data.name}${company ? `, ${company}` : ""}`,
        reason: `SDR handed off after “${data.outcome}”${data.notes ? `: ${data.notes.slice(0, 120)}` : ""}.`,
        sources: [
          { app: "salesforce", label: `Salesforce: ${data.object}`, url: sfLink(data.object, data.sfId) },
          { app: "salesforce", label: "Salesforce: Logged call", url: sfLink("Task", task.id) },
          ...(account ? [{ app: "salesforce" as const, label: "Salesforce: Account", url: sfLink("Account", account.id) }] : []),
        ],
        account, person: { name: data.name, email: data.email, sfId: data.sfId }, draft: null,
        meta: { sfObject: data.object, meetingDate: data.meetingDate, ad, company }, due_at: `${data.meetingDate}T09:00:00Z`,
      }]);
    }
    return { taskId: task.id, statusUpdated, ad };
  });
