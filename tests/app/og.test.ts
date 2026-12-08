import { expect, test, vi } from "vitest";
import { renderOgImage, weeklyPeaks } from "@/lib/og/renderOg";
import { makeYear } from "../helpers";

test("weeklyPeaks: one value per week column, the week's busiest day", () => {
  const y = makeYear(2025, (i) => (i === 10 ? 9 : 1));
  const peaks = weeklyPeaks(y);
  expect(peaks).toHaveLength(y.weeks);
  expect(Math.max(...peaks)).toBe(9);
});

test("renders a PNG", async () => {
  const res = await renderOgImage({ fetchYear: vi.fn().mockResolvedValue(makeYear(2026, (i) => i % 5)), today: () => "2026-12-08", login: "ruzzidanali" });
  expect(res.status).toBe(200);
  expect(res.headers.get("content-type")).toBe("image/png");
});

test("still renders when GitHub fails", async () => {
  const res = await renderOgImage({ fetchYear: vi.fn().mockRejectedValue(new Error("down")), today: () => "2026-12-08", login: "ruzzidanali" });
  expect(res.status).toBe(200);
});
