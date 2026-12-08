import { describe, expect, it } from "vitest";
import { airliner, controlTower, kliaTerminal, satelliteTerminal } from "@/lib/city/airport";
import { grandstand, pitBuilding } from "@/lib/city/circuit";
import { bounds, type MeshData } from "@/lib/city/mesh";

function wellFormed(m: MeshData) {
  expect(m.positions.length % 9).toBe(0);
  expect(m.positions.length).toBeGreaterThan(0);
  for (let i = 0; i < m.normals.length; i += 3) expect(Math.hypot(m.normals[i], m.normals[i + 1], m.normals[i + 2])).toBeCloseTo(1, 4);
}

describe("KLIA and Sepang pieces", () => {
  const pieces: [string, MeshData][] = [
    ["terminal", kliaTerminal(18, 7)],
    ["satellite", satelliteTerminal()],
    ["control tower", controlTower()],
    ["grandstand", grandstand(22)],
    ["pit building", pitBuilding(20)],
  ];
  for (const [name, m] of pieces) {
    it(`${name} is well-formed, on the ground and at 3 or under`, () => {
      wellFormed(m);
      const b = bounds(m);
      expect(b.min[1]).toBeGreaterThanOrEqual(-1e-6);
      expect(b.max[1]).toBeLessThanOrEqual(3 + 1e-6);
    });
  }

  it("builds an airliner that faces +z and sits on its wheels", () => {
    const m = airliner();
    wellFormed(m);
    const b = bounds(m);
    expect(b.min[1]).toBeCloseTo(0, 3);
    expect(b.max[2]).toBeGreaterThan(1.1); // nose ahead
    expect(b.max[0] - b.min[0]).toBeGreaterThan(2); // wingspan
    expect(b.max[2] - b.min[2]).toBeGreaterThan(2.2); // length
  });

  it("fits the terminal inside its footprint (plus the kerbside canopy)", () => {
    const b = bounds(kliaTerminal(18, 7));
    expect(b.max[0] - b.min[0]).toBeLessThanOrEqual(18 + 1e-6);
    expect(b.max[2]).toBeLessThanOrEqual(3.5 + 1.0 + 1e-6);
  });
});
