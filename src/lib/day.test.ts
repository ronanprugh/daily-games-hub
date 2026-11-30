import { describe, expect, it } from "vitest";
import { addDays, dayIn, formatDay, isTimeZone, playDayError } from "./day";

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

describe("addDays and formatDay", () => {
  it("crosses month and year ends", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });

  it("names the day the same in every server zone", () => {
    expect(formatDay("2026-11-29")).toBe("Sunday, November 29");
    expect(formatDay("2026-11-29", true)).toBe("Nov 29");
  });
});

describe("playDayError", () => {
  const today = "2026-11-29";

  it("allows today and earlier days", () => {
    expect(playDayError(today, today)).toBeNull();
    expect(playDayError("2026-11-20", today)).toBeNull();
  });

  it("refuses the future, the distant past, and non-dates", () => {
    expect(playDayError("2026-11-30", today)).toMatch(/hasn't happened/);
    expect(playDayError("2025-11-28", today)).toMatch(/year/);
    expect(playDayError("2026-02-30", today)).toBe("Bad date.");
    expect(playDayError("yesterday", today)).toBe("Bad date.");
  });
});
