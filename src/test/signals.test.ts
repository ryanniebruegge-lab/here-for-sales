import { describe, expect, it } from "vitest";
import { channelTier } from "@/lib/sources.functions";
describe("Slack channel priority", () => {
  it("client-named channels rank first", () => expect(channelTier("ext-vanguard-poc", "Vanguard Group")).toBe("client"));
  it("POC channels are deal channels", () => expect(channelTier("acme-poc", "Vanguard")).toBe("deal"));
  it("sales channel is a deal channel", () => expect(channelTier("sales", "Vanguard")).toBe("deal"));
  it("others rank last", () => expect(channelTier("random", "Vanguard")).toBe("other"));
});
