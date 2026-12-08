import { expect, test } from "vitest";
import { levelFor } from "@/lib/sound/ambience";

test("levelFor: quiet floor, full at max, clamped, monotonic", () => {
  expect(levelFor(0, 10)).toBe(0.08);
  expect(levelFor(10, 10)).toBe(1);
  expect(levelFor(500, 10)).toBe(1);
  expect(levelFor(2, 10)).toBeLessThan(levelFor(5, 10));
  expect(levelFor(1, 0)).toBe(1); // max guarded
});
