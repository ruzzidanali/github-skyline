import { describe, expect, it } from "vitest";
import { generateCity, type Rect } from "@/lib/city/generate";
import { mulberry32 } from "@/lib/city/random";

const overlaps = (a: Rect, b: Rect) =>
  Math.abs(a.x - b.x) < (a.w + b.w) / 2 - 1e-6 && Math.abs(a.z - b.z) < (a.d + b.d) / 2 - 1e-6;

/** Plinth, plaza and ring road together. */
const CORE: Rect = { x: 0, z: 0, w: 65, d: 18 };

describe("mulberry32", () => {
  it("is repeatable and in [0, 1)", () => {
    const a = mulberry32(1);
    const b = mulberry32(1);
    for (let i = 0; i < 100; i++) {
      const v = a();
      expect(v).toBe(b());
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
});

describe("generateCity", () => {
  const full = generateCity("full");
  const lite = generateCity("lite");

  it("is deterministic", () => {
    expect(generateCity("full")).toEqual(full);
  });

  it("keeps buildings, trees and parked cars off the board, plaza and ring road", () => {
    for (const b of full.buildings) expect(overlaps(b, CORE)).toBe(false);
    for (const t of full.trees) expect(overlaps({ x: t.x, z: t.z, w: 0.1, d: 0.1 }, CORE)).toBe(false);
    for (const c of full.parked) expect(overlaps({ x: c.x, z: c.z, w: 0.1, d: 0.1 }, CORE)).toBe(false);
  });

  it("keeps buildings off every road", () => {
    for (const b of full.buildings) for (const r of full.roads) expect(overlaps(b, r)).toBe(false);
  });

  it("keeps blocks next to the ring low, and every building under 10", () => {
    for (const b of full.buildings) {
      if (Math.abs(b.x) <= 44 && Math.abs(b.z) <= 20.5) expect(b.h).toBeLessThanOrEqual(3);
      expect(b.h).toBeLessThanOrEqual(10);
      expect(b.h).toBeGreaterThan(0);
    }
  });

  it("shrinks the city on phones", () => {
    for (const b of lite.buildings) {
      expect(Math.abs(b.x) + b.w / 2).toBeLessThanOrEqual(57);
      expect(Math.abs(b.z) + b.d / 2).toBeLessThanOrEqual(33.5);
    }
    expect(lite.buildings.length).toBeLessThan(full.buildings.length);
  });

  it("has every kind of block", () => {
    expect(full.buildings.some((b) => b.roof === "pitched")).toBe(true);
    expect(full.parks.length).toBeGreaterThan(0);
    expect(full.carparks.length).toBeGreaterThan(0);
    expect(full.lamps.length).toBeGreaterThan(0);
  });

  it("does not depend on the year's board width", () => {
    expect(full.ring).toEqual({ hx: 31, hz: 7.5 });
  });
});
