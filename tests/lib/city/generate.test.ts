import { describe, expect, it } from "vitest";
import { generateCity, kitFootprint, kitHeight, type Rect } from "@/lib/city/generate";
import { mulberry32 } from "@/lib/city/random";
import { KIT } from "@/lib/city/kit";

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
  const isCar = (m: string) => KIT[m as keyof typeof KIT].file === "cars";
  const isTree = (m: string) => m.startsWith("tree");

  it("is deterministic", () => {
    expect(generateCity("full")).toEqual(full);
  });

  it("keeps everything off the board, plaza and ring road", () => {
    for (const k of full.kit) expect(overlaps(kitFootprint(k), CORE)).toBe(false);
    for (const s of full.specials) expect(overlaps(s, CORE)).toBe(false);
    for (const l of full.landmarks) expect(overlaps(l.lot, CORE)).toBe(false);
  });

  it("keeps kit models, specials and landmark lots off every road", () => {
    for (const r of full.roads) {
      for (const k of full.kit) expect(overlaps(kitFootprint(k), r)).toBe(false);
      for (const s of full.specials) expect(overlaps(s, r)).toBe(false);
      for (const l of full.landmarks) expect(overlaps(l.lot, r)).toBe(false);
    }
  });

  it("keeps buildings next to the ring at 3 or under, and every kit building at 3.5 or under", () => {
    for (const k of full.kit) {
      if (isCar(k.model) || isTree(k.model)) continue;
      if (Math.abs(k.x) <= 44 && Math.abs(k.z) <= 20.5) expect(kitHeight(k)).toBeLessThanOrEqual(3 + 1e-6);
      expect(kitHeight(k)).toBeLessThanOrEqual(3.5 + 1e-6);
    }
  });

  it("turns shop and house fronts toward the nearer long street of their lot", () => {
    for (const k of full.kit) {
      if (!k.model.startsWith("building-") || k.model.includes("skyscraper")) continue;
      const pav = full.pavements.find((p) => Math.abs(k.x - p.x) <= p.w / 2 && Math.abs(k.z - p.z) <= p.d / 2)!;
      const fx = Math.sin(k.rotY);
      const fz = Math.cos(k.rotY);
      // Front points away from the lot centre.
      expect(fx * (k.x - pav.x) + fz * (k.z - pav.z)).toBeGreaterThan(0);
    }
  });

  it("places all four landmarks, on desktop and on phones", () => {
    for (const plan of [full, lite]) {
      expect(plan.landmarks.map((l) => l.kind).sort()).toEqual(["klcc", "kltower", "merdeka118", "trx"]);
    }
    expect(full.landmarks.find((l) => l.kind === "kltower")!.base).toBeGreaterThan(0);
  });

  it("places a school, a hospital, a mall and a mosque", () => {
    expect(full.specials.map((s) => s.kind).sort()).toEqual(["hospital", "mall", "mosque", "school"]);
    for (const s of full.specials) expect(Math.abs(s.z)).toBeLessThanOrEqual(20.5);
  });

  it("has a waterfall, lakes, a fountain, parks and car parks", () => {
    expect(full.nature.waterfall.top).toBeGreaterThan(1);
    expect(full.nature.lakes.length).toBeGreaterThanOrEqual(2);
    expect(full.nature.fountains.length).toBeGreaterThanOrEqual(1);
    expect(full.parks.length).toBeGreaterThan(0);
    expect(full.carparks.length).toBeGreaterThan(0);
    expect(full.kit.some((k) => isCar(k.model))).toBe(true);
    expect(full.kit.some((k) => k.model.includes("skyscraper"))).toBe(true);
  });

  it("shrinks the city on phones but keeps the landmark district", () => {
    for (const k of lite.kit) {
      const f = kitFootprint(k);
      expect(Math.abs(f.x) + f.w / 2).toBeLessThanOrEqual(57);
      expect(Math.abs(f.z) + f.d / 2).toBeLessThanOrEqual(33.5);
    }
    expect(lite.kit.length).toBeLessThan(full.kit.length);
    expect(lite.nature.waterfall.top).toBeGreaterThan(1);
  });

  it("does not depend on the year's board width", () => {
    expect(full.ring).toEqual({ hx: 31, hz: 7.5 });
  });
});
