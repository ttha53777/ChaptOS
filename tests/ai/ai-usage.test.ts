// Ask Chapt's daily allowance (lib/services/ai-usage-service), the pure parts.
// The counting itself is DB-backed: tests/tenancy/rls-enforced.test.ts.

import { describe, it, expect } from "vitest";
import { dailyTurnLimit, usageDay, capReply, DEFAULT_DAILY_TURNS } from "@/lib/services/ai-usage-service";

describe("dailyTurnLimit", () => {
  it("defaults when unset or junk", () => {
    for (const raw of [undefined, "", "  ", "abc", "-5", "2.5"]) expect(dailyTurnLimit(raw), String(raw)).toBe(DEFAULT_DAILY_TURNS);
  });
  it("takes a whole number, and 0 means no cap", () => {
    expect(dailyTurnLimit("100")).toBe(100);
    expect(dailyTurnLimit("0")).toBeNull();
  });
});

describe("usageDay — the org's calendar day", () => {
  // 03:30 UTC on Dec 5 is still the evening of Dec 4 in New York.
  const late = new Date("2026-12-05T03:30:00Z");
  it("follows the org's time zone", () => {
    expect(usageDay("America/New_York", late).toISOString()).toBe("2026-12-04T00:00:00.000Z");
    expect(usageDay("Asia/Tokyo", late).toISOString()).toBe("2026-12-05T00:00:00.000Z");
  });
  it("falls back to UTC with no zone", () => {
    expect(usageDay(null, late).toISOString()).toBe("2026-12-05T00:00:00.000Z");
  });
});

describe("capReply", () => {
  const winter = new Date("2026-12-04T15:00:00Z");
  it("names the limit, the reset and what still works", () => {
    const t = capReply(60, "America/New_York", winter);
    expect(t).toContain("60 questions");
    expect(t).toContain("midnight (EST)");
    expect(t).toMatch(/where is/);
  });
  it("says UTC without a zone, or with a bad one", () => {
    expect(capReply(60, null, winter)).toContain("midnight (UTC)");
    expect(capReply(60, "Not/AZone", winter)).toContain("midnight (UTC)");
  });
});
