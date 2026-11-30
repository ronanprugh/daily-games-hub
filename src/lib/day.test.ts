import { describe, expect, it } from "vitest";
import { dayIn, isTimeZone } from "./day";

// 00:47 UTC on Nov 30 is 18:47 on Nov 29 in Chicago: the evening that broke.
const evening = new Date("2026-11-30T00:47:00Z");

describe("dayIn", () => {
  it("uses the player's zone, not the server's UTC", () => {
    expect(dayIn("America/Chicago", evening)).toBe("2026-11-29");
    expect(dayIn("Asia/Tokyo", evening)).toBe("2026-11-30");
  });

  it("falls back to UTC for a missing or bogus zone", () => {
    expect(dayIn(undefined, evening)).toBe("2026-11-30");
    expect(dayIn("Not/AZone", evening)).toBe("2026-11-30");
  });
});

describe("isTimeZone", () => {
  it("accepts IANA zones and rejects junk", () => {
    expect(isTimeZone("America/New_York")).toBe(true);
    expect(isTimeZone("'; DROP TABLE")).toBe(false);
    expect(isTimeZone("")).toBe(false);
  });
});
