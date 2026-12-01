import { describe, expect, it } from "vitest";
import { canSend, handoffTitle, isValidItem, itemId, nextProspect, visibleFor } from "@/lib/flight";

const draft = { to: "a@b.com", subject: "Re: pricing", body: "Hi" };

describe("Flight Deck rules", () => {
  it("a to-do needs a reason and at least one linked source", () => {
    expect(isValidItem({ reason: "Opened email", sources: [{ app: "salesforce", label: "Salesforce: Lead", url: "https://x/y" }] })).toBe(true);
    expect(isValidItem({ reason: "", sources: [{ app: "salesforce", label: "x", url: "https://x" }] })).toBe(false);
    expect(isValidItem({ reason: "Opened email", sources: [] })).toBe(false);
  });
  it("nothing sends without explicit approval", () => {
    expect(canSend({ status: "open", draft }, false)).toBe(false);
    expect(canSend({ status: "open", draft }, true)).toBe(true);
    expect(canSend({ status: "done", draft }, true)).toBe(false);
    expect(canSend({ status: "open", draft: null }, true)).toBe(false);
  });
  it("done and dismissed to-dos leave the list; roles see their own", () => {
    expect(visibleFor("sdr")({ role: "any", status: "open" })).toBe(true);
    expect(visibleFor("sdr")({ role: "ad", status: "open" })).toBe(false);
    expect(visibleFor("ad")({ role: "ad", status: "done" })).toBe(false);
  });
  it("outbound moves to the next prospect and ends empty", () => {
    const list = [{ email: "a@x.com" }, { email: "b@x.com" }];
    expect(nextProspect(list, ["A@x.com"])).toEqual({ next: { email: "b@x.com" }, remaining: 1 });
    expect(nextProspect(list, ["a@x.com", "b@x.com"])).toEqual({ next: null, remaining: 0 });
  });
  it("same signal keeps the same id", () => {
    expect(itemId.engagement("12", "2026-11-25T10:00:00Z")).toBe(itemId.engagement("12", "2026-11-25T10:00:00.000Z"));
    expect(handoffTitle("2026-12-03")).toBe("Prep for intro and demo on Thu, Dec 3");
  });
});
