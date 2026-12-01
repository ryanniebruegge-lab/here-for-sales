import { describe, expect, it } from "vitest";
import { SIGNALS_WINDOW_DAYS, isIgnoredChannel, slackPermalink } from "@/lib/rules";
describe("Slack signals filters", () => {
  it("window is 90 days", () => expect(SIGNALS_WINDOW_DAYS).toBe(90));
  it("ignores london office", () => expect(isIgnoredChannel("london-office")).toBe(true));
  it("ignores office_london", () => expect(isIgnoredChannel("office_london")).toBe(true));
  it("keeps london client channel", () => expect(isIgnoredChannel("ext-london-stock-exchange")).toBe(false));
  it("builds permalink", () => expect(slackPermalink("https://acme.slack.com/", "C123", "1700000000.123456")).toBe("https://acme.slack.com/archives/C123/p1700000000123456"));
});
