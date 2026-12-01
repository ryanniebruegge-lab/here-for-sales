// Pure Flight Deck rules shared by server and UI. Tested in src/test/flight.test.ts.
export type Role = "sdr" | "ad";
export type ItemKind = "engagement" | "reply" | "hot-lead" | "handoff";
export type ItemStatus = "open" | "done" | "dismissed";
export interface SourceLink { label: string; url: string; app: "salesforce" | "hubspot" | "gmail" | "amplemarket" }
export interface Person { name: string; email: string | null; sfId?: string | null; hsId?: string | null }
export interface Draft { to: string; subject: string; body: string; gmailDraftId?: string | null; threadId?: string | null }
export interface FlightItem {
  id: string; role: Role | "any"; kind: ItemKind; title: string; reason: string; sources: SourceLink[];
  status: ItemStatus; account: { id: string; name: string } | null; person: Person | null; draft: Draft | null;
  meta: Record<string, string | number | boolean | null>; due_at: string | null; created_at: string;
}

export const SF_BASE = import.meta.env["VITE_SALESFORCE_INSTANCE_URL"] ?? "https://your-org.my.salesforce.com";
export const sfLink = (object: string, id: string) => `${SF_BASE}/lightning/r/${object}/${id}/view`;
export const hsContactLink = (portalId: string | number, id: string) => `https://app.hubspot.com/contacts/${portalId}/record/0-1/${id}`;
export const gmailThreadLink = (threadId: string) => `https://mail.google.com/mail/u/0/#all/${threadId}`;

/** Stable ids so the same signal never creates a second to-do. */
export const itemId = {
  engagement: (hsId: string, at: string) => `eng-${hsId}-${new Date(at).getTime()}`,
  reply: (threadId: string) => `reply-${threadId}`,
  hotLead: (leadId: string) => `lead-${leadId}`,
  handoff: (sfId: string, date: string) => `handoff-${sfId}-${date}`,
};

/** A to-do is only valid with a reason and at least one source link. */
export function isValidItem(i: Pick<FlightItem, "reason" | "sources">): boolean {
  return i.reason.trim().length > 0 && i.sources.some((s) => /^https?:\/\//.test(s.url));
}

export function visibleFor(role: Role) {
  return (i: Pick<FlightItem, "role" | "status">) => i.status === "open" && (i.role === "any" || i.role === role);
}

/** Only drafts can be sent, and only with an explicit approval. */
export function canSend(i: Pick<FlightItem, "draft" | "status">, approved: boolean): boolean {
  return approved === true && i.status === "open" && !!i.draft && i.draft.to.length > 0 && i.draft.body.trim().length > 0;
}

export const OUTCOMES = ["Connected", "Left voicemail", "No answer", "Meeting booked", "Not interested", "Wrong contact"] as const;
export type Outcome = (typeof OUTCOMES)[number];

export function handoffTitle(meetingDate: string): string {
  const d = new Date(`${meetingDate}T12:00:00Z`);
  const label = Number.isNaN(d.getTime()) ? meetingDate : d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
  return `Prep for intro and demo on ${label}`;
}

/** Next prospect = first on today's list not yet logged today. */
export function nextProspect<T extends { email: string }>(list: T[], logged: string[]): { next: T | null; remaining: number } {
  const done = new Set(logged.map((e) => e.toLowerCase()));
  const left = list.filter((p) => !done.has(p.email.toLowerCase()));
  return { next: left[0] ?? null, remaining: left.length };
}

export function engagementText(name: string, kind: "open" | "click", content: string | null): string {
  return kind === "click" ? `${name} clicked ${content ? `“${content}”` : "a tracked link"}` : `${name} opened ${content ? `“${content}”` : "a marketing email"}`;
}
