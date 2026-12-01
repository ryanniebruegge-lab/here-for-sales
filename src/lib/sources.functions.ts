import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { hsPath, hsPost } from "./hubspot.server";
import { slackPost } from "./slack.server";
import { SIGNALS_WINDOW_DAYS, isIgnoredChannel, slackPermalink } from "./rules";

let slackBase: Promise<string> | null = null;
const workspaceUrl = () => (slackBase ??= slackPost<any>("auth.test", {}).then((r) => r.url as string).catch(() => { slackBase = null; return ""; }));

const nameSchema = z.object({ name: z.string().trim().min(1).max(120) });

export interface Engagement {
  id: string; name: string; title: string | null; email: string | null; stage: string | null;
  opens: number; clicks: number; lastOpen: string | null; lastClick: string | null; last: string | null; url: string;
}

export const getMarketing = createServerFn({ method: "GET" })
  .inputValidator((i) => nameSchema.parse(i))
  .handler(async ({ data }) => {
    const r = await hsPost<any>(hsPath("contacts", "/search"), {
      filterGroups: [{ filters: [{ propertyName: "company", operator: "CONTAINS_TOKEN", value: data.name }] }],
      properties: ["firstname", "lastname", "email", "jobtitle", "lifecyclestage", "hs_email_open", "hs_email_click", "hs_email_last_open_date", "hs_email_last_click_date"],
      sorts: [{ propertyName: "hs_email_last_open_date", direction: "DESCENDING" }],
      limit: 40,
    });
    const contacts: Engagement[] = (r.results ?? []).map((c: any) => {
      const p = c.properties ?? {};
      return {
        id: c.id, name: [p.firstname, p.lastname].filter(Boolean).join(" ") || p.email || "Unknown",
        title: p.jobtitle ?? null, email: p.email ?? null,
        stage: p.lifecyclestage && !/^\d+$/.test(p.lifecyclestage) ? p.lifecyclestage : null,
        opens: Number(p.hs_email_open ?? 0), clicks: Number(p.hs_email_click ?? 0),
        lastOpen: p.hs_email_last_open_date ?? null, lastClick: p.hs_email_last_click_date ?? null,
        last: [p.hs_email_last_open_date, p.hs_email_last_click_date].filter(Boolean).sort().pop() ?? null, url: c.url ?? "",
      };
    });
    return {
      total: r.total ?? contacts.length,
      opens: contacts.reduce((s, c) => s + c.opens, 0),
      clicks: contacts.reduce((s, c) => s + c.clicks, 0),
      contacts: contacts.sort((a, b) => (b.last ?? "").localeCompare(a.last ?? "")),
    };
  });

export interface Signal { channel: string; text: string; author: string; bot: boolean; ts: string; link: string; tier: "client" | "deal" | "other" }

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
export function channelTier(channel: string, client: string): Signal["tier"] {
  const c = slug(channel), first = slug(client.split(/\s+/)[0] ?? "");
  if (first.length >= 3 && c.includes(first)) return "client";
  if (/poc|sales/.test(channel.toLowerCase())) return "deal";
  return "other";
}

const clean = (t: string) => String(t ?? "").replace(/<@[A-Z0-9]+\|([^>]+)>/g, "@$1").replace(/<@[A-Z0-9]+>/g, "@someone").replace(/<#[A-Z0-9]+\|([^>]+)>/g, "#$1").replace(/<(https?:[^|>]+)\|?([^>]*)>/g, (_: string, u: string, l: string) => l || u).slice(0, 400);

export const getSignals = createServerFn({ method: "GET" })
  .inputValidator((i) => nameSchema.parse(i))
  .handler(async ({ data }) => {
    const first = slug(data.name.split(/\s+/)[0] ?? "");
    const cutoff = Date.now() - SIGNALS_WINDOW_DAYS * 86_400_000;
    const after = new Date(cutoff).toISOString().slice(0, 10);
    const [search, chans, base] = await Promise.all([
      slackPost<any>("assistant.search.context", {
        query: `"${data.name.replace(/"/g, "")}" after:${after}`, content_types: ["messages"],
        channel_types: ["public_channel", "private_channel"], sort: "timestamp", sort_dir: "desc", limit: 20, include_bots: true,
      }),
      first.length >= 3
        ? slackPost<any>("conversations.list", { types: "public_channel,private_channel", exclude_archived: true, limit: 1000 }).catch(() => ({ channels: [] }))
        : Promise.resolve({ channels: [] }),
      workspaceUrl(),
    ]);
    const out: Signal[] = (search.results?.messages ?? []).map((m: any) => ({
      channel: m.channel_name ?? "channel", text: clean(m.content), author: m.author_name || (m.is_author_bot ? "Bot" : "Someone"),
      bot: !!m.is_author_bot, ts: new Date(Number(m.message_ts) * 1000).toISOString(), link: m.permalink || (base && m.channel_id ? slackPermalink(base, m.channel_id, m.message_ts) : ""),
      tier: channelTier(m.channel_name ?? "", data.name),
    }));
    const clientChans = (chans.channels ?? []).filter((c: any) => slug(c.name).includes(first) && !isIgnoredChannel(c.name)).slice(0, 3);
    const hist = await Promise.all(clientChans.map((c: any) =>
      slackPost<any>("conversations.history", { channel: c.id, limit: 5, oldest: String(Math.floor(cutoff / 1000)) }).then((h) => ({ c, h })).catch(() => null)));
    for (const x of hist) {
      if (!x) continue;
      for (const m of x.h.messages ?? []) {
        if (!m.text) continue;
        out.push({ channel: x.c.name, text: clean(m.text), author: m.user_profile?.real_name || (m.bot_id ? "Bot" : "Teammate"),
          bot: !!m.bot_id, ts: new Date(Number(m.ts) * 1000).toISOString(), link: base ? slackPermalink(base, x.c.id, m.ts) : "", tier: "client" });
      }
    }
    const seen = new Set<string>();
    const mentions = (x: Signal) => x.tier === "client" || slug(x.text).includes(first);
    const rank = { client: 0, deal: 1, other: 2 };
    return out.filter(mentions).filter((s) => !isIgnoredChannel(s.channel) && new Date(s.ts).getTime() >= cutoff).filter((s) => { const k = s.channel + s.ts; if (seen.has(k)) return false; seen.add(k); return true; })
      .sort((a, b) => rank[a.tier] - rank[b.tier] || b.ts.localeCompare(a.ts)).slice(0, 25);
  });

export interface CallItem {
  id: string; title: string; url: string; started: string; minutes: number;
  brief: string | null; nextSteps: string[]; people: string[];
}

export const getCalls = createServerFn({ method: "GET" })
  .inputValidator((i) => nameSchema.parse(i))
  .handler(async ({ data }) => {
    const { recentCalls, gong } = await import("./gong.server");
    const key = data.name.toLowerCase().split(/\s+/)[0]!.replace(/[^a-z0-9]/g, "");
    const all = await recentCalls();
    const matched = all
      .filter((c) => c.title?.toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).includes(key) || c.title?.toLowerCase().includes(data.name.toLowerCase()))
      .sort((a, b) => b.started.localeCompare(a.started))
      .slice(0, 8);
    if (!matched.length) return { total: 0, minutes: 0, calls: [] as CallItem[] };
    let detail: Record<string, any> = {};
    try {
      const r = await gong<any>("/v2/calls/extensive", { method: "POST", body: {
        filter: { callIds: matched.map((c) => c.id) },
        contentSelector: { exposedFields: { parties: true, content: { brief: true, keyPoints: true, highlights: true } } },
      } });
      for (const c of r.calls ?? []) detail[c.metaData?.id] = c;
    } catch (e) { console.error(e); }
    const calls: CallItem[] = matched.map((c) => {
      const d = detail[c.id];
      const steps = (d?.content?.highlights ?? [])
        .filter((h: any) => /next step|action/i.test(h.title ?? ""))
        .flatMap((h: any) => (h.items ?? []).map((x: any) => x.text)).filter(Boolean).slice(0, 3);
      return {
        id: c.id, title: c.title, url: c.url, started: c.started, minutes: Math.round(c.duration / 60),
        brief: d?.content?.brief ?? null, nextSteps: steps,
        people: (d?.parties ?? []).filter((p: any) => p.affiliation === "External" && p.name).map((p: any) => p.name).slice(0, 4),
      };
    });
    return { total: calls.length, minutes: calls.reduce((s, c) => s + c.minutes, 0), calls };
  });

export interface TicketItem {
  id: number; subject: string; status: string; priority: string | null;
  requester: string | null; created: string; updated: string; url: string;
}

export const getTickets = createServerFn({ method: "GET" })
  .inputValidator((i) => nameSchema.parse(i))
  .handler(async ({ data }) => {
    const { zdGet, ZENDESK_BASE } = await import("./zendesk.server");
    const term = data.name.replace(/["()\\]/g, "").split(/\s+/)[0]!;
    const r = await zdGet<any>(
      `/api/v2/search?query=${encodeURIComponent(`type:ticket status<solved "${term}"`)}&per_page=25&sort_by=updated_at&sort_order=desc`,
    );
    const raw = (r.results ?? []).filter((t: any) => t.result_type === "ticket" || t.subject);
    const ids = [...new Set(raw.map((t: any) => t.requester_id).filter(Boolean))].slice(0, 50);
    const names = new Map<number, string>();
    if (ids.length) {
      try {
        const u = await zdGet<any>(`/api/v2/users/show_many?ids=${ids.join(",")}`);
        for (const x of u.users ?? []) names.set(x.id, x.name);
      } catch (e) { console.error(e); }
    }
    const tickets: TicketItem[] = raw.map((t: any) => ({
      id: t.id, subject: t.subject ?? "(no subject)", status: t.status ?? "new", priority: t.priority ?? null,
      requester: names.get(t.requester_id) ?? t.via?.source?.from?.name ?? null,
      created: t.created_at, updated: t.updated_at,
      url: `${ZENDESK_BASE}/agent/tickets/${t.id}`,
    }));
    const count = (s: string) => tickets.filter((t) => t.status === s).length;
    return { tickets, newCount: count("new"), open: count("open"), pending: count("pending"), hold: count("hold") };
  });

export interface JiraItem {
  key: string; summary: string; project: string; type: string; status: string;
  category: "todo" | "doing" | "done"; updated: string; release: string | null; url: string;
}

export const getRequests = createServerFn({ method: "GET" })
  .inputValidator((i) => nameSchema.parse(i))
  .handler(async ({ data }) => {
    const { jiraPost, JIRA_SITE } = await import("./jira.server");
    const term = data.name.replace(/["\\]/g, "").split(/\s+/)[0]!;
    const r = await jiraPost<any>("/rest/api/3/search/jql", {
      jql: `(summary ~ "${term}" OR text ~ "\\"${data.name.replace(/["\\]/g, "")}\\"") AND updated >= -365d ORDER BY updated DESC`,
      fields: ["summary", "project", "status", "issuetype", "updated", "fixVersions"],
      maxResults: 30,
    });
    const items: JiraItem[] = (r.issues ?? []).map((i: any) => {
      const f = i.fields ?? {};
      const k = f.status?.statusCategory?.key;
      return {
        key: i.key, summary: f.summary ?? "", project: f.project?.name ?? "", type: f.issuetype?.name ?? "",
        status: f.status?.name ?? "", category: k === "done" ? "done" : k === "indeterminate" ? "doing" : "todo",
        updated: f.updated, release: f.fixVersions?.[0]?.name ?? null, url: `${JIRA_SITE}/browse/${i.key}`,
      };
    });
    const count = (c: JiraItem["category"]) => items.filter((x) => x.category === c).length;
    return { items, open: count("todo"), doing: count("doing"), done: count("done") };
  });
