import { expect, test } from "vitest";
import { formatDay, isAfter, todayIn, weekdayName } from "@/lib/skyline/dates";

test("formatDay does not shift days across timezones", () => {
  process.env.TZ = "America/Los_Angeles";
  expect(formatDay("2026-10-14")).toBe("Wed 14 Oct"); // 2026-10-14 is a Wednesday
  expect(formatDay("2026-01-01")).toBe("Thu 1 Jan");
});

test("todayIn uses the given timezone", () => {
  const now = new Date("2026-12-07T17:30:00Z"); // 01:30 on 8 Dec in KL
  expect(todayIn("Asia/Kuala_Lumpur", now)).toBe("2026-12-08");
  expect(todayIn("UTC", now)).toBe("2026-12-07");
});

test("weekdayName and isAfter", () => {
  expect(weekdayName(0)).toBe("Sunday");
  expect(weekdayName(6)).toBe("Saturday");
  expect(isAfter("2026-12-09", "2026-12-08")).toBe(true);
  expect(isAfter("2026-12-08", "2026-12-08")).toBe(false);
});
