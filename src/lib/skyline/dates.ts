/**
 * Calendar dates stay as "YYYY-MM-DD" strings. Never pass them to `new Date(str)`
 * for display: that is UTC midnight, which shows as the previous day west of UTC.
 */

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const dayFormat = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

/** Today's date in a timezone, as "YYYY-MM-DD". */
export function todayIn(tz: string, now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

/** "2026-10-14" → "Tue 14 Oct", identical in every timezone. */
export function formatDay(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  const parts = dayFormat.formatToParts(new Date(Date.UTC(y, m - 1, d)));
  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("weekday")} ${get("day")} ${get("month")}`;
}

/** 0 → "Sunday" … 6 → "Saturday". */
export function weekdayName(i: number): string {
  return WEEKDAYS[i] ?? "";
}

/** True when ISO date `a` is strictly after `b`. */
export function isAfter(a: string, b: string): boolean {
  return a > b;
}
