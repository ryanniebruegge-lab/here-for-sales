// Pure business rules shared by server and UI. Tested in src/test/rules.test.ts.
export const DAY = 86_400_000;

export const HOT_LEAD_SOURCES = ["Demo Request", "Website Discovery Call Calendar", "Incoming Call"];
export const HOT_LEAD_SLA_HOURS = 24;
export const ZOMBIE_DAYS = 30;
export const DRIFT_PUSHES = 2;
export const BIG_DEAL = 250_000;

export function daysSince(date: string | null | undefined, now = Date.now()): number | null {
  if (!date) return null;
  return Math.floor((now - new Date(date).getTime()) / DAY);
}

/** Open deal with no activity for 30+ days (or never). */
export function isZombie(lastActivity: string | null | undefined, now = Date.now()): boolean {
  const d = daysSince(lastActivity, now);
  return d === null || d >= ZOMBIE_DAYS;
}

/** Close date pushed repeatedly. */
export function isDrifting(pushCount: number | null | undefined): boolean {
  return (pushCount ?? 0) >= DRIFT_PUSHES;
}

export type SlaState = "met" | "at-risk" | "breached";
/** Hot lead SLA: first touch within 24h of creation. */
export function hotLeadSla(createdAt: string, firstTouch: string | null, now = Date.now()): SlaState {
  const created = new Date(createdAt).getTime();
  const deadline = created + HOT_LEAD_SLA_HOURS * 3_600_000;
  if (firstTouch) return new Date(firstTouch).getTime() <= deadline ? "met" : "breached";
  if (now > deadline) return "breached";
  return deadline - now < 6 * 3_600_000 ? "at-risk" : "met";
}

export type ActionKind = "hot-lead" | "zombie" | "drift" | "closing" | "single-thread";
export interface ActionItem {
  id: string;
  kind: ActionKind;
  title: string;
  detail: string;
  account?: { id: string; name: string } | undefined;
  amount?: number | undefined;
  score: number;
}

const KIND_WEIGHT: Record<ActionKind, number> = {
  "hot-lead": 90,
  closing: 70,
  zombie: 55,
  "single-thread": 45,
  drift: 40,
};

/** Score = kind weight + deal size bonus (log scale, max 30). */
export function scoreAction(kind: ActionKind, amount = 0): number {
  const sizeBonus = amount > 0 ? Math.min(30, Math.round(Math.log10(amount) * 5)) : 0;
  return KIND_WEIGHT[kind] + sizeBonus;
}

export function rankActions(items: ActionItem[]): ActionItem[] {
  return [...items].sort((a, b) => b.score - a.score || (b.amount ?? 0) - (a.amount ?? 0));
}

/** Client brief: never more than 5 short lines. */
export const BRIEF_MAX_LINES = 5;
export function briefLines(text: string): string[] {
  return text.split("\n").map((l) => l.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, "").trim()).filter(Boolean).slice(0, BRIEF_MAX_LINES);
}

/** Jira product-request sections, in display order. */
export const REQUEST_GROUPS = ["discovery", "prioritised", "cancelled", "resolved", "closed"] as const;
export type RequestGroup = (typeof REQUEST_GROUPS)[number];
export function requestGroup(status: string, category: "todo" | "doing" | "done"): RequestGroup {
  const s = status.toLowerCase().trim();
  if (["discovery", "to review", "under review", "in review", "needs more info"].includes(s)) return "discovery";
  if (["prioritized", "prioritised", "selected for development", "in progress"].includes(s)) return "prioritised";
  if (s === "cancelled" || s === "canceled") return "cancelled";
  if (s === "resolved") return "resolved";
  if (s === "done" || s === "closed") return "closed";
  return category === "todo" ? "discovery" : category === "doing" ? "prioritised" : "closed";
}

/** Meeting timing relative to now: "soon" = starts within 30 minutes. */
export type MeetingState = "upcoming" | "soon" | "now" | "done";
export function meetingState(start: string, end: string, now = Date.now()): MeetingState {
  const s = new Date(start).getTime(), e = new Date(end).getTime();
  if (now >= e) return "done";
  if (now >= s) return "now";
  return s - now <= 30 * 60_000 ? "soon" : "upcoming";
}

/** Hours left until the hot-lead SLA deadline (negative once breached). */
export function slaTimeLeft(created: string, now = Date.now()): number {
  return HOT_LEAD_SLA_HOURS - (now - new Date(created).getTime()) / 3_600_000;
}

/** Marketing engagement window from the most recent open/click: last 30 days, 30-60 days, or quiet. */
export type EngagementWindow = "recent" | "previous" | "quiet";
export function engagementWindow(last: string | null, now = Date.now()): EngagementWindow {
  const d = daysSince(last, now);
  if (d === null || d >= 60) return "quiet";
  return d < 30 ? "recent" : "previous";
}

/** Overall status across several apps: all connected, some, none, or still checking. */
export type OverallStatus = "all" | "some" | "none" | "checking";
export function overallStatus(states: (string | undefined)[]): OverallStatus {
  if (!states.length || states.some((s) => s === undefined)) return "checking";
  const live = states.filter((s) => s === "connected").length;
  return live === states.length ? "all" : live === 0 ? "none" : "some";
}

/** Slack signals: only the last N days, and never the London office channel. */
export const SIGNALS_WINDOW_DAYS = 90;
export function isIgnoredChannel(name: string): boolean {
  const s = name.toLowerCase().replace(/[^a-z0-9]/g, "");
  return /london.*office|office.*london/.test(s);
}
/** Build a Slack message permalink from the workspace URL, channel id and message ts. */
export function slackPermalink(base: string, channelId: string, ts: string): string {
  return `${base.replace(/\/?$/, "/")}archives/${channelId}/p${ts.replace(".", "")}`;
}
