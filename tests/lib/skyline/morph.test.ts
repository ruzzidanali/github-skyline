import { expect, test } from "vitest";
import { morphTargets, type TowerSlot } from "@/lib/skyline/layout";

const slot = (key: string, height: number, date = "2026-01-01"): TowerSlot => ({
  key, x: Number(key.split("-")[0]), z: Number(key.split("-")[1]) - 3, height, day: { date, count: 1, weekday: 0, week: 0 },
});

test("keys in both years morph from old to new height", () => {
  const t = morphTargets([slot("0-4", 1)], [slot("0-4", 3, "2025-01-02")]);
  expect(t[0]).toMatchObject({ key: "0-4", from: 1, to: 3 });
  expect(t[0].day?.date).toBe("2025-01-02");
});

test("new keys grow from 0; vanished keys sink to 0 with no day", () => {
  const t = morphTargets([slot("1-1", 2)], [slot("2-2", 5)]);
  const grown = t.find((e) => e.key === "2-2")!;
  const sunk = t.find((e) => e.key === "1-1")!;
  expect(grown).toMatchObject({ from: 0, to: 5 });
  expect(sunk).toMatchObject({ from: 2, to: 0, day: null });
});

test("next-year entries come first, in next order", () => {
  const t = morphTargets([slot("9-0", 1)], [slot("0-1", 1), slot("0-2", 1)]);
  expect(t.map((e) => e.key)).toEqual(["0-1", "0-2", "9-0"]);
});
