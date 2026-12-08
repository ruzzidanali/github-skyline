import { expect, test } from "vitest";
import { Vector3 } from "three";
import { buildPrintable, toSTL } from "@/lib/export/stl";
import { PRINT } from "@/config";
import { emptyYear, makeYear } from "../../helpers";

const year2026 = makeYear(2026, (i) => (i % 7) * 4 + (i === 100 ? 300 : 0));

test("printable fits the print box and sits on z = 0", () => {
  const geo = buildPrintable(year2026);
  geo.computeBoundingBox();
  const s = geo.boundingBox!.getSize(new Vector3());
  expect(s.x).toBeLessThanOrEqual(PRINT.maxX);
  expect(s.y).toBeLessThanOrEqual(PRINT.maxY);
  expect(s.z).toBeLessThanOrEqual(PRINT.maxZ);
  expect(geo.boundingBox!.min.z).toBeCloseTo(0);
  expect(s.z).toBeGreaterThan(PRINT.maxZ * 0.9); // the busiest days reach near full height
});

test("empty year still prints a plinth with stubs", () => {
  const geo = buildPrintable(emptyYear(2024));
  geo.computeBoundingBox();
  expect(geo.boundingBox!.max.z).toBeCloseTo(PRINT.plinthMm + PRINT.minTowerMm);
});

test("toSTL returns a non-empty binary STL", async () => {
  const blob = toSTL(buildPrintable(makeYear(2025, () => 1)));
  expect(blob.size).toBeGreaterThan(84); // 80-byte header + triangle count
  expect(blob.type).toBe("model/stl");
});
