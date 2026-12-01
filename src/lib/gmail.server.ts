// CONNECTOR: Gmail API. Provide an OAuth access token with compose/send/readonly scopes.
import { demoMode, requiredEnv, responseJson } from "./connectors/config.server";

const base = () => (process.env["GMAIL_API_BASE_URL"] ?? "https://gmail.googleapis.com/gmail/v1").replace(/\/$/, "");
export const gmailConnected = () => demoMode() || !!process.env["GMAIL_ACCESS_TOKEN"];

const demoMessages = [
  { id: "gmail-1", threadId: "thread-1", snippet: "Thanks for the demo. Could you send pricing for 50 users?", internalDate: String(Date.now() - 3_600_000), payload: { headers: [
    { name: "From", value: "Maya Chen <maya@brightpath.example>" }, { name: "To", value: "you@example.com" },
    { name: "Subject", value: "Re: HERE demo follow-up" }, { name: "Date", value: new Date(Date.now() - 3_600_000).toISOString() }, { name: "Message-ID", value: "<demo-message-1@example.com>" },
  ] } },
  { id: "gmail-2", threadId: "thread-2", snippet: "Looking forward to the security review.", internalDate: String(Date.now() - 86_400_000), payload: { headers: [
    { name: "From", value: "Elena Rodriguez <elena@acme.example>" }, { name: "To", value: "you@example.com" },
    { name: "Subject", value: "Re: Security review" }, { name: "Date", value: new Date(Date.now() - 86_400_000).toISOString() }, { name: "Message-ID", value: "<demo-message-2@example.com>" },
  ] } },
];
const demoDrafts = new Map<string, any>();

export async function gmail<T = any>(path: string, init?: { method?: string; body?: unknown }): Promise<T> {
  if (demoMode()) {
    const method = init?.method ?? "GET";
    if (path.startsWith("/users/me/messages?")) {
      const q = new URLSearchParams(path.split("?")[1]).get("q") ?? "";
      const replySearch = q.includes("subject:re");
      const email = q.match(/from:([^\s]+)/)?.[1]?.toLowerCase();
      const messages = demoMessages.filter((m) => replySearch ? m.threadId === "thread-1" : !email || m.payload.headers.some((h) => h.value.toLowerCase().includes(email)));
      return { messages: messages.map(({ id, threadId }) => ({ id, threadId })) } as T;
    }
    const messageMatch = path.match(/^\/users\/me\/messages\/([^?]+)/);
    if (messageMatch) return demoMessages.find((m) => m.id === messageMatch[1]) as T;
    if (path === "/users/me/drafts" && method === "POST") {
      const id = `draft-${demoDrafts.size + 1}`;
      const draft = { id, ...(init?.body as any) };
      demoDrafts.set(id, draft);
      return { id } as T;
    }
    if (path.startsWith("/users/me/drafts/") && method === "PUT") {
      const id = path.split("/").pop()!;
      demoDrafts.set(id, { id, ...(init?.body as any) });
      return { id } as T;
    }
    if (path === "/users/me/drafts/send" || path === "/users/me/messages/send") return { id: `sent-${Date.now()}`, threadId: "thread-1" } as T;
    return {} as T;
  }
  const res = await fetch(`${base()}${path}`, {
    method: init?.method ?? "GET",
    headers: { Authorization: `Bearer ${requiredEnv("GMAIL_ACCESS_TOKEN")}`, "Content-Type": "application/json", Accept: "application/json" },
    body: init?.body ? JSON.stringify(init.body) : null,
  });
  return responseJson<T>(res, "Gmail");
}

const b64 = (s: string) => btoa(Array.from(new TextEncoder().encode(s), (b) => String.fromCharCode(b)).join(""));
const header = (v: string) => (/^[\x00-\x7F]*$/.test(v) ? v : `=?UTF-8?B?${b64(v)}?=`);
export function rawEmail(to: string, subject: string, body: string, inReplyTo?: string | null) {
  const lines = [`To: ${to}`, `Subject: ${header(subject)}`, "MIME-Version: 1.0", 'Content-Type: text/plain; charset="UTF-8"'];
  if (inReplyTo) lines.push(`In-Reply-To: ${inReplyTo}`, `References: ${inReplyTo}`);
  return b64([...lines, "", body].join("\r\n")).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export const hdr = (m: any, name: string) => (m?.payload?.headers ?? []).find((h: any) => h.name.toLowerCase() === name.toLowerCase())?.value ?? "";
export const meta = (id: string) => gmail<any>(`/users/me/messages/${id}?format=metadata&metadataHeaders=From&metadataHeaders=To&metadataHeaders=Subject&metadataHeaders=Date&metadataHeaders=Message-ID`);
