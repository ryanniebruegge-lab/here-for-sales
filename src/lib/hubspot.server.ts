// CONNECTOR: HubSpot REST API. Live credentials and endpoints: CONNECTORS.md.
import { demoMode, requiredEnv, responseJson } from "./connectors/config.server";
import { demoHubSpotContacts } from "./connectors/demo-data.server";

const API_BASE = () => (process.env["HUBSPOT_API_BASE_URL"] ?? "https://api.hubapi.com").replace(/\/$/, "");
export const hsPath = (objectType: string, suffix = "") => `/crm/objects/2026-09/${objectType}${suffix}`;
export const hubspotConfigured = () => demoMode() || !!process.env["HUBSPOT_ACCESS_TOKEN"];

export async function hsGet<T = any>(path: string): Promise<T> {
  if (demoMode()) return { portalId: 123456 } as T;
  const res = await fetch(`${API_BASE()}${path}`, {
    headers: { Authorization: `Bearer ${requiredEnv("HUBSPOT_ACCESS_TOKEN")}`, Accept: "application/json" },
  });
  return responseJson<T>(res, "HubSpot");
}

export async function hsPost<T = any>(path: string, body: unknown): Promise<T> {
  if (demoMode()) {
    const input = body as { filterGroups?: { filters?: { propertyName?: string; operator?: string; value?: string }[] }[] };
    const filters = input.filterGroups?.flatMap((g) => g.filters ?? []) ?? [];
    let rows = [...demoHubSpotContacts];
    const company = filters.find((f) => f.propertyName === "company")?.value?.toLowerCase();
    const email = filters.find((f) => f.propertyName === "email")?.value?.toLowerCase();
    if (company) rows = rows.filter((c) => String(c.properties.company).toLowerCase().includes(company));
    if (email) rows = rows.filter((c) => c.properties.email === email);
    if (filters.some((f) => f.propertyName === "hs_email_last_click_date" || f.propertyName === "hs_email_last_open_date")) {
      const cutoff = Math.min(...filters.map((f) => Number(f.value)).filter(Number.isFinite));
      rows = rows.filter((c) => Number(new Date(c.properties.hs_email_last_click_date ?? c.properties.hs_email_last_open_date)) >= cutoff);
    }
    return { total: rows.length, results: rows } as T;
  }
  const res = await fetch(`${API_BASE()}${path}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${requiredEnv("HUBSPOT_ACCESS_TOKEN")}`, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(body),
  });
  return responseJson<T>(res, "HubSpot");
}

export const verifyHubspot = () => demoMode() ? Promise.resolve() : hsGet("/account-info/v3/details").then(() => undefined);
