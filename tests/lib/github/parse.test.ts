import { expect, test } from "vitest";
import fixture from "../../fixtures/calendar-2026.json";
import { parseCalendar } from "@/lib/github/parse";

test("keeps weekday rows and week columns from the calendar", () => {
  const y = parseCalendar(fixture, 2026, "2026-12-08");
  const jan1 = y.days.find((d) => d.date === "2026-01-01")!;
  expect(jan1).toMatchObject({ weekday: 4, week: 0 }); // Thursday, first column
  const jan4 = y.days.find((d) => d.date === "2026-01-04")!;
  expect(jan4).toMatchObject({ weekday: 0, week: 1 }); // first Sunday starts column 1
});

test("drops days after today and outside the year", () => {
  const y = parseCalendar(fixture, 2026, "2026-12-08");
  expect(y.days.some((d) => d.date > "2026-12-08")).toBe(false);
  expect(y.days.every((d) => d.date.startsWith("2026-"))).toBe(true);
  expect(y.days.at(-1)!.date).toBe("2026-12-08");
});

test("weeks counts the whole year's columns, so the plinth does not change size", () => {
  expect(parseCalendar(fixture, 2026, "2026-12-08").weeks).toBe(53);
  expect(parseCalendar(fixture, 2026, "2026-02-01").weeks).toBe(53);
});

test("total equals the sum of kept days, years sorted ascending", () => {
  const y = parseCalendar(fixture, 2026, "2026-12-08");
  expect(y.total).toBe(y.days.reduce((s, d) => s + d.count, 0));
  expect(y.years).toEqual([2023, 2025, 2026]);
  expect(y.year).toBe(2026);
});
