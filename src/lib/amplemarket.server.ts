// CONNECTOR: Amplemarket REST API. Supply an API key with lead-list and sequence access.
import { demoMode, requiredEnv, responseJson } from "./connectors/config.server";
import { demoProspects } from "./connectors/demo-data.server";

const BASE = () => (process.env["AMPLEMARKET_API_BASE_URL"] ?? "https://api.amplemarket.com").replace(/\/$/, "");
export const amplemarketConnected = () => demoMode() || !!process.env["AMPLEMARKET_API_KEY"];

export async function ample<T = any>(path: string): Promise<T> {
  if (demoMode()) {
    if (path === "/lead-lists") return { lead_lists: [{ id: "demo-today", name: "Today · Priority demo requests", created_at: new Date().toISOString() }] } as T;
    if (path === "/lead-lists/demo-today") return { leads: demoProspects.map((p) => ({ email: p.email, name: p.name, title: p.title, company_name: p.company })) } as T;
    return { sequences: [{ sequence_id: "demo-sequence", sequence_name: "Enterprise demo follow-up", status: "Active", current_step: 2, steps: [
      { name: "Intro email", sent_at: new Date(Date.now() - 172_800_000).toISOString() },
      { name: "Follow-up call", scheduled_at: new Date(Date.now() + 86_400_000).toISOString() },
    ] }] } as T;
  }
  const res = await fetch(`${BASE()}${path}`, { headers: { Authorization: `Bearer ${requiredEnv("AMPLEMARKET_API_KEY")}`, Accept: "application/json" } });
  return responseJson<T>(res, "Amplemarket");
}

export interface Prospect { email: string; name: string; title: string | null; company: string | null; listName: string; url: string }
export async function todaysProspects(): Promise<Prospect[]> {
  const lists = await ample<any>("/lead-lists");
  const arr: any[] = lists.lead_lists ?? lists.data ?? (Array.isArray(lists) ? lists : []);
  const latest = arr.sort((a, b) => String(b.created_at ?? "").localeCompare(String(a.created_at ?? "")))[0];
  if (!latest) return [];
  const detail = await ample<any>(`/lead-lists/${latest.id}`);
  const leads: any[] = detail.leads ?? detail.lead_list?.leads ?? [];
  return leads.filter((l) => l.email).map((l) => ({
    email: l.email, name: l.name ?? [l.first_name, l.last_name].filter(Boolean).join(" ") ?? l.email,
    title: l.title ?? null, company: l.company_name ?? l.company ?? null, listName: latest.name ?? "Today's list",
    url: `https://app.amplemarket.com/lead-lists/${latest.id}`,
  }));
}

export interface SequenceInfo { name: string; status: string | null; step: string | null; url: string; steps: { label: string; when: string | null }[] }
export async function sequenceFor(email: string): Promise<SequenceInfo[]> {
  const r = await ample<any>(`/sequences/leads?email=${encodeURIComponent(email)}`).catch(() => ample<any>(`/sequences?lead_email=${encodeURIComponent(email)}`));
  const arr: any[] = r.sequences ?? r.leads ?? r.data ?? [];
  return arr.map((s) => ({
    name: s.sequence_name ?? s.name ?? "Sequence", status: s.status ?? null, step: s.current_step != null ? String(s.current_step) : null,
    url: s.sequence_id || s.id ? `https://app.amplemarket.com/sequences/${s.sequence_id ?? s.id}` : "https://app.amplemarket.com",
    steps: (s.steps ?? []).map((x: any) => ({ label: x.name ?? x.type ?? "Step", when: x.scheduled_at ?? x.sent_at ?? null })),
  }));
}
