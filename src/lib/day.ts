/**
 * "Today" in the player's own time zone.
 *
 * The server runs in UTC, so its own idea of today rolls over at 6 PM in
 * Chicago — every evening, a day's plays looked like yesterday's. The browser
 * reports its IANA zone in a cookie (see TimeZoneSync) and the day is worked
 * out there instead.
 */

export const TZ_COOKIE = "dgh_tz";

/** True when `tz` is an IANA zone this runtime knows, e.g. "America/Chicago". */
export function isTimeZone(tz: string | undefined): tz is string {
  if (!tz || tz.length > 64) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/** `YYYY-MM-DD` for `now` in `tz`, or in UTC when the zone is missing or bad. */
export function dayIn(tz: string | undefined, now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: isTimeZone(tz) ? tz : "UTC",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

/** `day` moved by `n` days. Works on the calendar date alone, so no zone. */
export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

/** "Sunday, November 29" — or with `short`, "Nov 29". */
export function formatDay(day: string, short = false): string {
  const [y, m, d] = day.split("-").map(Number) as [number, number, number];
  return new Intl.DateTimeFormat(
    "en-US",
    short
      ? { timeZone: "UTC", month: "short", day: "numeric" }
      : { timeZone: "UTC", weekday: "long", month: "long", day: "numeric" },
  ).format(new Date(Date.UTC(y, m - 1, d)));
}

/** How far back a score can be logged. */
export const MAX_DAYS_BACK = 365;

/**
 * Why `day` cannot take a score, or null when it can: a real date, not after
 * the player's today, and no more than a year back.
 */
export function playDayError(day: string, today: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || addDays(day, 0) !== day) return "Bad date.";
  if (day > today) return "That day hasn't happened yet.";
  if (day < addDays(today, -MAX_DAYS_BACK)) return "That is more than a year ago.";
  return null;
}
