import type { Day, YearData } from "@/lib/skyline/types";

/** A year of days from 1 Jan up to `until` (inclusive) with counts from `countFor`. */
export function makeYear(year: number, countFor: (i: number, date: string) => number = () => 0, until = `${year}-12-31`): YearData {
  const days: Day[] = [];
  const jan1 = new Date(Date.UTC(year, 0, 1));
  const offset = jan1.getUTCDay();
  for (let t = jan1.getTime(), i = 0; ; t += 864e5, i++) {
    const d = new Date(t);
    const date = d.toISOString().slice(0, 10);
    if (d.getUTCFullYear() !== year || date > until) break;
    days.push({ date, count: countFor(i, date), weekday: d.getUTCDay(), week: Math.floor((i + offset) / 7) });
  }
  const lastDec = new Date(Date.UTC(year, 11, 31));
  const dayOfYear = Math.round((lastDec.getTime() - jan1.getTime()) / 864e5);
  return { year, total: days.reduce((s, d) => s + d.count, 0), days, weeks: Math.floor((dayOfYear + offset) / 7) + 1, years: [year] };
}

export const emptyYear = (year: number) => makeYear(year);

export const day = (i: number, count: number): Day => ({ date: `2026-01-${String((i % 28) + 1).padStart(2, "0")}`, count, weekday: i % 7, week: Math.floor(i / 7) });
