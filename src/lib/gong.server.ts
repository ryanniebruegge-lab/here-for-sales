// CONNECTOR: Gong REST API. Use an API key pair or set GONG_ACCESS_TOKEN for Bearer auth.
import { basicAuth, demoMode, requiredEnv, responseJson } from "./connectors/config.server";
import { demoGongCalls } from "./connectors/demo-data.server";

const base = () => (process.env["GONG_API_BASE_URL"] ?? "https://api.gong.io").replace(/\/$/, "");
const authorization = () => process.env["GONG_ACCESS_TOKEN"]
  ? `Bearer ${process.env["GONG_ACCESS_TOKEN"]}`
  : basicAuth(requiredEnv("GONG_ACCESS_KEY"), requiredEnv("GONG_ACCESS_KEY_SECRET"));
export const gongConfigured = () => demoMode() || !!(process.env["GONG_ACCESS_TOKEN"] || (process.env["GONG_ACCESS_KEY"] && process.env["GONG_ACCESS_KEY_SECRET"]));

export async function gong<T = any>(path: string, init?: { method?: string; body?: unknown }): Promise<T> {
  if (demoMode()) {
    if (path.startsWith("/v2/calls/extensive")) {
      const calls = demoGongCalls.map((c) => ({ metaData: { id: c.id }, parties: [
        { affiliation: "External", name: c.title.startsWith("Acme") ? "Elena Rodriguez" : "Sofia Patel" },
      ], content: {
        brief: c.title.startsWith("Acme") ? "Acme confirmed expansion goals and a security review." : "Northwind needs a developer workspace rollout plan.",
        highlights: [{ title: "Next steps", items: [{ text: c.title.startsWith("Acme") ? "Send the final security questionnaire" : "Share a phased rollout proposal" }] }],
      } }));
      return { calls } as T;
    }
    if (path.startsWith("/v2/users")) return { users: [{ id: "demo-user" }] } as T;
    return { calls: demoGongCalls, records: {} } as T;
  }
  const res = await fetch(`${base()}${path}`, {
    method: init?.method ?? "GET",
    headers: { Authorization: authorization(), "Content-Type": "application/json", Accept: "application/json" },
    body: init?.body ? JSON.stringify(init.body) : null,
  });
  return responseJson<T>(res, "Gong");
}

type RawCall = { id: string; url: string; title: string; started: string; duration: number; scope: string };
let cache: { at: number; calls: RawCall[] } | null = null;

export async function recentCalls(): Promise<RawCall[]> {
  if (cache && Date.now() - cache.at < 600_000) return cache.calls;
  const from = new Date(Date.now() - 120 * 86_400_000).toISOString();
  const calls: RawCall[] = [];
  let cursor: string | undefined;
  for (let i = 0; i < 8; i++) {
    const q = new URLSearchParams({ fromDateTime: from, toDateTime: new Date().toISOString() });
    if (cursor) q.set("cursor", cursor);
    const r = await gong<any>(`/v2/calls?${q}`);
    calls.push(...(r.calls ?? []));
    cursor = r.records?.cursor;
    if (!cursor) break;
  }
  cache = { at: Date.now(), calls };
  return calls;
}

export const verifyGong = async () => { await gong("/v2/users"); };
