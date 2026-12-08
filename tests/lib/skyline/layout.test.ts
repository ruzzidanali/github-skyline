import { expect, test } from "vitest";
import { layoutCity } from "@/lib/skyline/layout";
import { SCENE } from "@/config";
import { emptyYear, makeYear } from "../../helpers";

const year2026 = makeYear(2026, (i) => (i % 5) * 3);

test("one slot per kept day, centred grid", () => {
  const { slots, width, depth } = layoutCity(year2026);
  expect(slots).toHaveLength(year2026.days.length);
  expect(width).toBe(year2026.weeks + 2);
  expect(depth).toBe(9);
  const xs = slots.map((s) => s.x);
  expect(Math.min(...xs) + Math.max(...xs)).toBeCloseTo(0);
  const zs = slots.map((s) => s.z);
  expect(Math.min(...zs)).toBe(-3); // Sunday row at the back
  expect(Math.max(...zs)).toBe(3);
});

test("slots carry a stable week-weekday key and the scaled height", () => {
  const { slots, max } = layoutCity(year2026);
  const jan1 = slots.find((s) => s.day.date === "2026-01-01")!;
  expect(jan1.key).toBe("0-4");
  expect(max).toBeGreaterThanOrEqual(1);
  expect(slots.every((s) => s.height >= SCENE.minHeight && s.height <= SCENE.maxHeight)).toBe(true);
});

test("empty year gives stub heights, no NaN", () => {
  const { slots } = layoutCity(emptyYear(2024));
  expect(slots.every((s) => s.height === 0.15)).toBe(true);
});

test("partial current year keeps the full-year plinth width", () => {
  const partial = makeYear(2026, () => 2, "2026-03-01");
  expect(layoutCity(partial).width).toBe(year2026.weeks + 2);
});
