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
