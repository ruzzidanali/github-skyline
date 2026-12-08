import { expect, test } from "vitest";
import { heightFor, scaleMax } from "@/lib/skyline/heights";
import { SCENE } from "@/config";
import { day, emptyYear } from "../../helpers";

test("empty data: max 1 and stub height", () => {
  expect(scaleMax(emptyYear(2024).days)).toBe(1);
  expect(heightFor(0, 1)).toBe(0.15);
});

test("one outlier day does not flatten the city", () => {
  const days = [...Array(200)].map((_, i) => day(i, 4)).concat(day(200, 300));
  const max = scaleMax(days);
  expect(max).toBeLessThan(10);
  expect(heightFor(4, max)).toBeGreaterThan(SCENE.maxHeight * 0.6);
  expect(heightFor(300, max)).toBe(SCENE.maxHeight);
});

test("heights grow with count and stay in range", () => {
  expect(heightFor(1, 20)).toBeGreaterThan(0.4);
  expect(heightFor(5, 20)).toBeLessThan(heightFor(10, 20));
  expect(heightFor(20, 20)).toBe(SCENE.maxHeight);
  expect(Number.isNaN(heightFor(3, 0))).toBe(false);
});
