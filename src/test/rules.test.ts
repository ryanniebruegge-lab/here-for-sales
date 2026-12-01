import { describe, expect, it } from "vitest";
import { hotLeadSla, isDrifting, isZombie, rankActions, scoreAction } from "@/lib/rules";

const now = new Date("2026-11-19T12:00:00Z").getTime();

describe("zombie rule", () => {
  it("flags 30+ days without activity", () => expect(isZombie("2026-10-20", now)).toBe(true));
  it("keeps 29 days alive", () => expect(isZombie("2026-10-21T12:00:00Z", now)).toBe(false));
  it("flags never-touched deals", () => expect(isZombie(null, now)).toBe(true));
});

describe("close-date drift", () => {
  it("flags two pushes", () => expect(isDrifting(2)).toBe(true));
  it("ignores one push", () => expect(isDrifting(1)).toBe(false));
});

describe("hot lead SLA (24h)", () => {
  it("met when touched within 24h", () =>
    expect(hotLeadSla("2026-11-18T13:00:00Z", "2026-11-19T10:00:00Z", now)).toBe("met"));
  it("breached when untouched after 24h", () =>
    expect(hotLeadSla("2026-11-18T11:00:00Z", null, now)).toBe("breached"));
  it("at risk inside the last 6h", () =>
    expect(hotLeadSla("2026-11-18T14:00:00Z", null, now)).toBe("at-risk"));
});

describe("My Day ranking", () => {
  it("puts hot leads above zombie deals of the same size", () => {
    const r = rankActions([
      { id: "z", kind: "zombie", title: "", detail: "", amount: 100000, score: scoreAction("zombie", 100000) },
      { id: "h", kind: "hot-lead", title: "", detail: "", score: scoreAction("hot-lead") },
    ]);
    expect(r[0]?.id).toBe("h");
  });
  it("bigger deals outrank smaller ones of the same kind", () => {
    expect(scoreAction("zombie", 1_000_000)).toBeGreaterThan(scoreAction("zombie", 10_000));
  });
});

import { briefLines } from "@/lib/rules";
describe("client brief", () => {
  it("caps at 5 lines and strips bullets", () => {
    const out = briefLines("- a\n2. b\n\nc\nd\ne\nf\ng");
    expect(out).toEqual(["a", "b", "c", "d", "e"]);
  });
});

import { requestGroup } from "@/lib/rules";
describe("product request groups", () => {
  it.each([
    ["To Review", "todo", "discovery"], ["Under Review", "doing", "discovery"], ["Needs more info", "doing", "discovery"], ["Discovery", "doing", "discovery"], ["In Review", "doing", "discovery"],
    ["Prioritized", "todo", "prioritised"], ["Selected for Development", "doing", "prioritised"], ["In Progress", "doing", "prioritised"],
    ["Cancelled", "done", "cancelled"], ["Resolved", "done", "resolved"], ["Done", "done", "closed"], ["Closed", "done", "closed"],
    ["Backlog", "todo", "discovery"], ["QA", "doing", "prioritised"], ["Won't do", "done", "closed"],
  ] as const)("%s → %s", (s, c, g) => expect(requestGroup(s, c)).toBe(g));
});

import { meetingState } from "@/lib/rules";
describe("meeting state", () => {
  const t = Date.parse("2026-11-19T12:00:00Z");
  it("done after end", () => expect(meetingState("2026-11-19T10:00:00Z", "2026-11-19T11:00:00Z", t)).toBe("done"));
  it("now while running", () => expect(meetingState("2026-11-19T11:30:00Z", "2026-11-19T12:30:00Z", t)).toBe("now"));
  it("soon within 30 min", () => expect(meetingState("2026-11-19T12:30:00Z", "2026-11-19T13:00:00Z", t)).toBe("soon"));
  it("upcoming beyond 30 min", () => expect(meetingState("2026-11-19T12:31:00Z", "2026-11-19T13:00:00Z", t)).toBe("upcoming"));
});

import { slaTimeLeft } from "@/lib/rules";
describe("SLA time left", () => {
  const t = Date.parse("2026-11-19T12:00:00Z");
  it("18h left for a lead created 6h ago", () => expect(slaTimeLeft("2026-11-19T06:00:00Z", t)).toBe(18));
  it("-14h for a lead created 38h ago", () => expect(slaTimeLeft("2026-11-17T22:00:00Z", t)).toBe(-14));
});

import { engagementWindow } from "@/lib/rules";
describe("engagementWindow", () => {
  const now = Date.parse("2026-11-19T12:00:00Z");
  it("last 30 days is recent", () => expect(engagementWindow("2026-10-21T12:00:00Z", now)).toBe("recent"));
  it("day 30 starts the previous window", () => expect(engagementWindow("2026-10-20T12:00:00Z", now)).toBe("previous"));
  it("60+ days or never is quiet", () => { expect(engagementWindow("2026-09-20T12:00:00Z", now)).toBe("quiet"); expect(engagementWindow(null, now)).toBe("quiet"); });
});
