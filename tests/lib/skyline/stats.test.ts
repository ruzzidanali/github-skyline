import { expect, test } from "vitest";
import { computeStats } from "@/lib/skyline/stats";
import { emptyYear, makeYear } from "../../helpers";

test("empty year: zeros, nulls, no NaN", () => {
  const s = computeStats(emptyYear(2024), "2026-12-08");
  expect(s).toEqual({ total: 0, activeDays: 0, longestStreak: 0, currentStreak: null, bestDay: null, busiestWeekday: null });
});

test("longest and current streak (today empty counts from yesterday)", () => {
  // Runs: 30 Nov–1 Dec (2 days), gap on 2 Dec, 3–7 Dec (5 days); today (8 Dec) has 0
  const active = new Set(["2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05", "2026-12-06", "2026-12-07"]);
  active.delete("2026-12-02");
  const y = makeYear(2026, (_, date) => (active.has(date) ? 2 : 0), "2026-12-08");
  const s = computeStats(y, "2026-12-08");
  expect(s.longestStreak).toBe(5);
  expect(s.currentStreak).toBe(5);
  expect(s.activeDays).toBe(7);
});

test("current streak is null for past years", () => {
  const y = makeYear(2025, () => 1);
  expect(computeStats(y, "2026-12-08").currentStreak).toBeNull();
  expect(computeStats(y, "2026-12-08").longestStreak).toBe(365);
});

test("best day is the max, earliest on ties; busiest weekday by total", () => {
  const y = makeYear(2026, (_, date) => (date === "2026-03-10" || date === "2026-05-05" ? 30 : date.endsWith("-14") ? 3 : 0), "2026-12-08");
  const s = computeStats(y, "2026-12-08");
  expect(s.bestDay).toMatchObject({ date: "2026-03-10", count: 30 });
  expect(s.busiestWeekday).toBe("Tuesday"); // 10 Mar and 5 May 2026 are both Tuesdays
});
