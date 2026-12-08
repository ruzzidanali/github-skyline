import { describe, expect, it } from "vitest";
import { closedSpline, flightPath, flightPose, FLIGHT_CEILING, KLIA_LINES, trackPose } from "@/lib/city/paths";
import { cityEdge, HIGHWAY_BOTTOM, planOutskirts, RACE_CARS, ZONE } from "@/lib/city/outskirts";
import { generateCity, type Rect } from "@/lib/city/generate";
import { makeTraffic } from "@/lib/city/traffic";
import { KIT } from "@/lib/city/kit";

const overlaps = (a: Rect, b: Rect) =>
  Math.abs(a.x - b.x) < (a.w + b.w) / 2 - 1e-6 && Math.abs(a.z - b.z) < (a.d + b.d) / 2 - 1e-6;

describe("closedSpline / trackPose", () => {
  const path = closedSpline([[0, 0], [10, 0], [10, 10], [0, 10]], 8);

  it("wraps without a jump", () => {
    const a = trackPose(path, 3);
    const b = trackPose(path, 3 + path.total);
    expect(b.x).toBeCloseTo(a.x, 6);
    expect(b.z).toBeCloseTo(a.z, 6);
    const end = trackPose(path, path.total - 1e-6);
    const start = trackPose(path, 0);
    expect(Math.hypot(end.x - start.x, end.z - start.z)).toBeLessThan(0.01);
  });

  it("passes through its control points", () => {
    expect(path.pts[0]).toEqual([0, 0]);
    expect(path.pts[8][0]).toBeCloseTo(10, 6);
  });

  it("faces the way it moves", () => {
    const p = trackPose(path, 1);
    const q = trackPose(path, 1.2);
    expect(Math.sin(p.rotY) * (q.x - p.x) + Math.cos(p.rotY) * (q.z - p.z)).toBeGreaterThan(0.19);
  });
});

describe("flight loop", () => {
  const path = flightPath();

  it("is continuous, including across the wrap", () => {
    for (let t = 0; t < path.total * 2; t += 0.05) {
      const a = flightPose(path, t);
      const b = flightPose(path, t + 0.05);
      expect(Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z)).toBeLessThan(1.2);
    }
  });

  it("rolls on the runway on the ground and stays under the ceiling", () => {
    let onRunway = 0;
    let maxY = 0;
    for (let t = 0; t < path.total; t += 0.1) {
      const p = flightPose(path, t);
      maxY = Math.max(maxY, p.y);
      expect(p.y).toBeGreaterThanOrEqual(0);
      if (Math.abs(p.z - KLIA_LINES.runwayZ) < 0.01 && p.y === 0) onRunway++;
      if (p.y === 0) expect(p.roll).toBe(0);
    }
    expect(onRunway).toBeGreaterThan(10);
    expect(maxY).toBeLessThanOrEqual(FLIGHT_CEILING);
    expect(maxY).toBeGreaterThan(5);
  });

  it("never flies over the city", () => {
    for (let t = 0; t < path.total; t += 0.2) expect(flightPose(path, t).z).toBeLessThan(cityEdge("full") - 20);
  });
});

describe("outskirts", () => {
  for (const density of ["full", "lite"] as const) {
    const o = planOutskirts(density);
    const city = generateCity(density);

    it(`(${density}) stays clear of the city's blocks and streets`, () => {
      const blocks = [...city.pavements, ...city.roads.filter((r) => r.z > cityEdge(density) + 1)];
      const venues = [...o.fields, o.klia.runway, o.klia.apron];
      for (const v of venues) for (const b of blocks) expect(overlaps(v, b)).toBe(false);
      for (const v of o.fields) expect(v.z + v.d / 2).toBeLessThanOrEqual(ZONE.top + 1e-6);
    });

    it(`(${density}) has a highway from the city's edge down to the zone`, () => {
      const sides = o.roads.filter((r) => r.d > r.w);
      expect(sides).toHaveLength(2);
      for (const s of sides) {
        expect(s.z + s.d / 2).toBeGreaterThanOrEqual(cityEdge(density));
        expect(s.z - s.d / 2).toBeLessThanOrEqual(HIGHWAY_BOTTOM);
      }
      expect(makeTraffic(density).some((c) => c.loop.cz - c.loop.hz <= HIGHWAY_BOTTOM + 1e-6)).toBe(true);
    });

    it(`(${density}) keeps the Sepang line inside its field`, () => {
      const f = o.fields[1];
      for (const [x, z] of o.sepang.line.pts) {
        expect(Math.abs(x - f.x)).toBeLessThanOrEqual(f.w / 2 - o.sepang.width / 2);
        expect(Math.abs(z - f.z)).toBeLessThanOrEqual(f.d / 2 - o.sepang.width / 2);
      }
    });
  }

  it("draws Sepang without the track running into itself", () => {
    const { pts, len, total } = planOutskirts("full").sepang.line;
    for (let i = 0; i < pts.length; i++) {
      for (let j = i + 1; j < pts.length; j++) {
        const along = Math.min(len[j] - len[i], total - (len[j] - len[i]));
        if (along < 6) continue;
        expect(Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1])).toBeGreaterThan(1.6);
      }
    }
  });

  it("races two of each F1 car from the Car Kit", () => {
    expect(RACE_CARS.filter((c) => c.model === "race")).toHaveLength(2);
    expect(RACE_CARS.filter((c) => c.model === "race-future")).toHaveLength(2);
    for (const c of RACE_CARS) expect(KIT[c.model].file).toBe("cars");
  });
});
