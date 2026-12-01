// CONNECTOR: Jira Cloud REST API. Set JIRA_BASE_URL, JIRA_EMAIL and JIRA_API_TOKEN.
import { basicAuth, demoMode, requiredEnv, responseJson } from "./connectors/config.server";
import { demoJiraIssues } from "./connectors/demo-data.server";

export const JIRA_SITE = process.env["JIRA_BASE_URL"] ?? "https://your-domain.atlassian.net";
const base = () => requiredEnv("JIRA_BASE_URL").replace(/\/$/, "");
const auth = () => basicAuth(requiredEnv("JIRA_EMAIL"), requiredEnv("JIRA_API_TOKEN"));
export const jiraConfigured = () => demoMode() || !!(process.env["JIRA_BASE_URL"] && process.env["JIRA_EMAIL"] && process.env["JIRA_API_TOKEN"]);

export async function jiraPost<T = any>(path: string, body: unknown): Promise<T> {
  if (demoMode()) {
    const input = body as { jql?: string };
    const term = input.jql?.match(/summary\s*~\s*"([^"]+)"/i)?.[1]?.toLowerCase() ?? "";
    return { issues: demoJiraIssues.filter((i) => !term || `${i.key} ${i.fields.summary}`.toLowerCase().includes(term)) } as T;
  }
  const res = await fetch(`${base()}${path}`, {
    method: "POST",
    headers: { Authorization: auth(), "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(body),
  });
  return responseJson<T>(res, "Jira");
}

export async function jiraGet<T = any>(path: string): Promise<T> {
  if (demoMode()) return { displayName: "Demo User" } as T;
  const res = await fetch(`${base()}${path}`, { headers: { Authorization: auth(), Accept: "application/json" } });
  return responseJson<T>(res, "Jira");
}

export const verifyJira = async () => { await jiraGet("/rest/api/3/myself"); };
