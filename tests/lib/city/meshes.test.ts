import { describe, expect, it } from "vitest";
import { KL_TOWER_HILL, LANDMARKS, LANDMARK_HEIGHT, hill, klTower, merdeka118, petronas, trx } from "@/lib/city/landmarks";
import { SPECIALS } from "@/lib/city/specials";
import { bounds, box, emptyMesh, type MeshData } from "@/lib/city/mesh";
import { SCENE } from "@/config";

function wellFormed(m: MeshData) {
  expect(m.positions.length % 9).toBe(0);
  expect(m.normals.length).toBe(m.positions.length);
  expect(m.colors.length).toBe(m.positions.length);
  for (let i = 0; i < m.normals.length; i += 3) {
    expect(Math.hypot(m.normals[i], m.normals[i + 1], m.normals[i + 2])).toBeCloseTo(1, 4);
  }
}

describe("mesh toolkit", () => {
  it("builds boxes whose walls face outward", () => {
    const m = emptyMesh();
    box(m, 0, 0, 0, 2, 1, 2, "#ffffff");
    wellFormed(m);
    for (let i = 0; i < m.positions.length; i += 9) {
      const cx = (m.positions[i] + m.positions[i + 3] + m.positions[i + 6]) / 3;
      const cy = (m.positions[i + 1] + m.positions[i + 4] + m.positions[i + 7]) / 3 - 0.5;
      const cz = (m.positions[i + 2] + m.positions[i + 5] + m.positions[i + 8]) / 3;
      expect(cx * m.normals[i] + cy * m.normals[i + 1] + cz * m.normals[i + 2]).toBeGreaterThan(0);
    }
  });
});

describe("landmarks", () => {
  it("stand in height order, none above the board's tallest tower", () => {
    expect(LANDMARK_HEIGHT.merdeka118).toBeGreaterThan(LANDMARK_HEIGHT.trx);
    expect(LANDMARK_HEIGHT.trx).toBeGreaterThan(LANDMARK_HEIGHT.klcc);
    expect(LANDMARK_HEIGHT.klcc).toBeGreaterThan(LANDMARK_HEIGHT.kltower);
    expect(LANDMARK_HEIGHT.merdeka118).toBeLessThanOrEqual(SCENE.maxHeight);
  });

  it("reach exactly their heights from the ground", () => {
    expect(bounds(merdeka118()).max[1]).toBeCloseTo(LANDMARK_HEIGHT.merdeka118, 2);
    expect(bounds(trx()).max[1]).toBeCloseTo(LANDMARK_HEIGHT.trx, 2);
    expect(bounds(petronas()).max[1]).toBeCloseTo(LANDMARK_HEIGHT.klcc, 2);
    expect(bounds(klTower()).max[1] + KL_TOWER_HILL).toBeCloseTo(LANDMARK_HEIGHT.kltower, 2);
    for (const m of [merdeka118(), trx(), petronas(), klTower()]) expect(bounds(m).min[1]).toBeCloseTo(0, 4);
  });

  it("are well-formed meshes", () => {
    for (const m of [merdeka118(), trx(), petronas(), klTower(), hill(3, 1)]) wellFormed(m);
  });

  it("gives KLCC two towers, either side of the centre", () => {
    const m = petronas();
    let left = 0;
    let right = 0;
    for (let i = 0; i < m.positions.length; i += 3) {
      if (m.positions[i + 1] < LANDMARK_HEIGHT.klcc * 0.7) continue;
      if (m.positions[i] < -0.3) left++;
      if (m.positions[i] > 0.3) right++;
      expect(Math.abs(m.positions[i])).toBeGreaterThan(0.2); // nothing tall in the middle
    }
    expect(left).toBeGreaterThan(0);
    expect(right).toBeGreaterThan(0);
  });

  it("fit inside their lots, cartoon girth included, at the same heights", () => {
    for (const [kind, build] of Object.entries(LANDMARKS)) {
      const m = build();
      wellFormed(m);
      const top = LANDMARK_HEIGHT[kind as keyof typeof LANDMARK_HEIGHT] - (kind === "kltower" ? KL_TOWER_HILL : 0);
      expect(bounds(m).max[1]).toBeCloseTo(top, 2);
      const b = bounds(m);
      expect(b.max[0] - b.min[0]).toBeLessThan(8.8);
      expect(b.max[2] - b.min[2]).toBeLessThan(8.8);
    }
  });
});

describe("special buildings", () => {
  for (const [name, build] of Object.entries(SPECIALS)) {
    it(`${name} fits its lot and stays at 3 or under`, () => {
      const w = 8.8;
      const d = 8.8;
      const m = build(w, d);
      wellFormed(m);
      const b = bounds(m);
      expect(b.min[0]).toBeGreaterThanOrEqual(-w / 2 - 1e-6);
      expect(b.max[0]).toBeLessThanOrEqual(w / 2 + 1e-6);
      expect(b.min[2]).toBeGreaterThanOrEqual(-d / 2 - 1e-6);
      expect(b.max[2]).toBeLessThanOrEqual(d / 2 + 1e-6);
      expect(b.max[1]).toBeLessThanOrEqual(3);
      expect(b.min[1]).toBeGreaterThanOrEqual(-1e-6);
    });
  }
});
