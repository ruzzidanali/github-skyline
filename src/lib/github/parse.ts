import type { Day, YearData } from "@/lib/skyline/types";
import { isAfter } from "@/lib/skyline/dates";

type RawDay = { date: string; contributionCount: number; weekday: number };

export type CalendarResponse = {
  data?: {
    user: {
      contributionsCollection: {
        contributionYears: number[];
        contributionCalendar: { totalContributions: number; weeks: { contributionDays: RawDay[] }[] };
      };
    } | null;
  };
};

/**
 * GitHub calendar → YearData. Week columns are renumbered so the first week that
 * holds a day of `year` is column 0. `weeks` counts the whole year's columns (not
 * just up to today) so the plinth keeps its size while the year is in progress.
 */
export function parseCalendar(raw: CalendarResponse, year: number, today: string): YearData {
  const collection = raw.data?.user?.contributionsCollection;
  const prefix = `${year}-`;
  const days: Day[] = [];
  let column = -1;

  for (const week of collection?.contributionCalendar.weeks ?? []) {
    const inYear = week.contributionDays.filter((d) => d.date.startsWith(prefix));
    if (!inYear.length) continue;
    column++;
    for (const d of inYear) {
      if (isAfter(d.date, today)) continue;
      days.push({ date: d.date, count: d.contributionCount, weekday: d.weekday, week: column });
    }
  }

  return {
    year,
    total: days.reduce((sum, d) => sum + d.count, 0),
    days,
    weeks: column + 1,
    years: [...(collection?.contributionYears ?? [])].sort((a, b) => a - b),
  };
}
