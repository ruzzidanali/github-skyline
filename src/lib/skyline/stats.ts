import type { Day, Stats, YearData } from "./types";
import { weekdayName } from "./dates";

/** Days are consecutive calendar days (the parser keeps every day up to today). */
export function computeStats(year: YearData, today: string): Stats {
  const days = year.days;
  let longest = 0;
  let run = 0;
  let best: Day | null = null;
  const perWeekday = [0, 0, 0, 0, 0, 0, 0];
  let total = 0;
  let active = 0;

  for (const d of days) {
    total += d.count;
    perWeekday[d.weekday] += d.count;
    if (d.count > 0) {
      active++;
      run++;
      longest = Math.max(longest, run);
      if (!best || d.count > best.count) best = d;
    } else {
      run = 0;
    }
  }

  let current: number | null = null;
  if (year.year === Number(today.slice(0, 4))) {
    let i = days.length - 1;
    if (i >= 0 && days[i].date === today && days[i].count === 0) i--; // today not over yet
    current = 0;
    while (i >= 0 && days[i].count > 0) {
      current++;
      i--;
    }
  }

  const topWeekday = perWeekday.indexOf(Math.max(...perWeekday));
  return {
    total,
    activeDays: active,
    longestStreak: longest,
    currentStreak: current,
    bestDay: best,
    busiestWeekday: total > 0 ? weekdayName(topWeekday) : null,
  };
}
