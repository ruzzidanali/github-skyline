import { expect, test } from "vitest";
import { render, screen } from "@testing-library/react";
import { StatsPanel } from "@/components/ui/StatsPanel";
import type { Stats } from "@/lib/skyline/types";

const base: Stats = {
  total: 1284,
  activeDays: 201,
  longestStreak: 17,
  currentStreak: null,
  bestDay: { date: "2026-10-14", count: 23, weekday: 3, week: 41 },
  busiestWeekday: "Tuesday",
};
const langs = ["TypeScript", "Dart", "C#", "Python", "Go"].map((name, i) => ({ name, color: "#123456", share: 0.2 - i * 0.01 }));

test("hides current streak when null, formats best day, renders language swatches", () => {
  const { container } = render(<StatsPanel stats={base} languages={langs} year={2025} />);
  expect(screen.queryByText("Current streak")).toBeNull();
  expect(screen.getByText("Wed 14 Oct · 23")).toBeTruthy();
  expect(screen.getByText("Tuesday")).toBeTruthy();
  expect(screen.getByText("1,284")).toBeTruthy();
  expect(container.querySelectorAll("[data-swatch]")).toHaveLength(5);
});

test("shows current streak for the current year", () => {
  render(<StatsPanel stats={{ ...base, currentStreak: 6 }} languages={[]} year={2026} />);
  expect(screen.getByText("Current streak")).toBeTruthy();
  expect(screen.getByText("6 days")).toBeTruthy();
});
