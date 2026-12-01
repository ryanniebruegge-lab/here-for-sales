import { describe, it, expect } from "vitest";
import { overallStatus } from "@/lib/rules";
describe("overallStatus", () => {
  it("green when every app is connected", () => expect(overallStatus(["connected", "connected"])).toBe("all"));
  it("amber when some are connected", () => expect(overallStatus(["connected", "error"])).toBe("some"));
  it("red when none are connected", () => expect(overallStatus(["error", "not-connected"])).toBe("none"));
  it("checking while loading", () => expect(overallStatus(["connected", undefined])).toBe("checking"));
});
