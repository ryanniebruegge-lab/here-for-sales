// CONNECTOR: Zendesk REST API. Use an API token belonging to an agent.
import { basicAuth, demoMode, requiredEnv, responseJson } from "./connectors/config.server";
import { demoZendeskTickets } from "./connectors/demo-data.server";

export const ZENDESK_BASE = process.env["ZENDESK_BASE_URL"] ?? "https://your-subdomain.zendesk.com";
const base = () => requiredEnv("ZENDESK_BASE_URL").replace(/\/$/, "");
const auth = () => basicAuth(`${requiredEnv("ZENDESK_EMAIL")}/token`, requiredEnv("ZENDESK_API_TOKEN"));
export const zendeskConfigured = () => demoMode() || !!(process.env["ZENDESK_BASE_URL"] && process.env["ZENDESK_EMAIL"] && process.env["ZENDESK_API_TOKEN"]);

export async function zdGet<T = any>(path: string): Promise<T> {
  if (demoMode()) {
    if (path.startsWith("/api/v2/users/show_many")) return { users: [
      { id: 71, name: "Elena Rodriguez" }, { id: 72, name: "Marcus Green" }, { id: 73, name: "Sofia Patel" },
    ] } as T;
    if (path.startsWith("/api/v2/users/me")) return { user: { id: 1, name: "Demo Agent" } } as T;
    const decoded = decodeURIComponent(path);
    const term = decoded.match(/type:ticket[^\"]*\"([^\"]+)\"/i)?.[1]?.toLowerCase() ?? "";
    return { results: demoZendeskTickets.filter((t) => !term || `${t.subject} ${t.via.source.from.name}`.toLowerCase().includes(term)) } as T;
  }
  const res = await fetch(`${base()}${path}`, { headers: { Authorization: auth(), Accept: "application/json" } });
  return responseJson<T>(res, "Zendesk");
}

export const verifyZendesk = async () => { await zdGet("/api/v2/users/me"); };
