// CONNECTOR: Slack Web API. Use a bot token with search and channel history scopes.
import { demoMode, requiredEnv, responseJson } from "./connectors/config.server";
import { demoSlackMessages } from "./connectors/demo-data.server";

export const slackConfigured = () => demoMode() || !!process.env["SLACK_BOT_TOKEN"];

export async function slackPost<T = any>(method: string, body: unknown): Promise<T> {
  if (demoMode()) {
    const input = body as Record<string, any>;
    if (method === "auth.test") return { ok: true, url: "https://demo.slack.com/" } as T;
    if (method === "assistant.search.context") {
      const quoted = String(input["query"] ?? "").match(/"([^"]+)"/)?.[1] ?? "";
      const term = quoted.split(/\s+/)[0]?.toLowerCase() ?? "";
      const messages = demoSlackMessages.filter((m) => !term || `${m.channel_name} ${m.content}`.toLowerCase().includes(term));
      return { ok: true, results: { messages } } as T;
    }
    if (method === "conversations.list") return { ok: true, channels: [
      { id: "C001", name: "acme-poc" }, { id: "C002", name: "northwind-sales" }, { id: "C003", name: "general" },
    ] } as T;
    if (method === "conversations.history") {
      const messages = demoSlackMessages.filter((m) => m.channel_id === input["channel"]).map((m) => ({ text: m.content, ts: m.message_ts, user_profile: { real_name: m.author_name } }));
      return { ok: true, messages } as T;
    }
    return { ok: true } as T;
  }
  const res = await fetch(`https://slack.com/api/${method}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${requiredEnv("SLACK_BOT_TOKEN")}`, "Content-Type": "application/json; charset=utf-8", Accept: "application/json" },
    body: JSON.stringify(body),
  });
  const json = await responseJson<T & { ok?: boolean; error?: string }>(res, `Slack ${method}`);
  if (json.ok === false) throw new Error(`Slack ${method} failed: ${json.error ?? "unknown error"}`);
  return json;
}

export const verifySlack = async () => { await slackPost("auth.test", {}); };
