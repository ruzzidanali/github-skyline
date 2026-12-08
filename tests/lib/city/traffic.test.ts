import { describe, expect, it } from "vitest";
import { KIT } from "@/lib/city/kit";
import { BIKE_OFFSET, carPose, makeBikes, makeTraffic, perimeter, LANE_OFFSET, type Loop } from "@/lib/city/traffic";

/** Distance from point to the loop's rectangle outline, and which side of travel it sits on. */
function sideOf(loop: Loop, dir: 1 | -1, s: number, offset = LANE_OFFSET) {
  const p = carPose(loop, dir, s, offset);
  const q = carPose(loop, dir, s + 0.01, offset);
  const dx = q.x - p.x;
  const dz = q.z - p.z;
  const onX = Math.abs(Math.abs(p.x - loop.cx) - loop.hx);
  const onZ = Math.abs(Math.abs(p.z - loop.cz) - loop.hz);
  const dist = Math.min(onX, onZ);
  // Offset vector from the centre line toward the car.
  const ox = onX < onZ ? p.x - (loop.cx + Math.sign(p.x - loop.cx) * loop.hx) : 0;
  const oz = onX < onZ ? 0 : p.z - (loop.cz + Math.sign(p.z - loop.cz) * loop.hz);
  // Left of (dx, dz) is (dz, -dx).
  return { dist, left: ox * dz + oz * -dx > 0, p, dx, dz };
}

const LOOP: Loop = { cx: 0, cz: 0, hx: 31, hz: 7.5 };

describe("carPose", () => {
  it("keeps to the left lane, in both directions", () => {
    for (const dir of [1, -1] as const) {
      // Skip the corners, where the lane turns.
      for (let s = 3; s < perimeter(LOOP); s += 5.3) {
        const p = carPose(LOOP, dir, s);
        if (Math.abs(Math.abs(p.x) - LOOP.hx) < 2.5 && Math.abs(Math.abs(p.z) - LOOP.hz) < 2.5) continue;
        const r = sideOf(LOOP, dir, s);
        expect(r.dist).toBeCloseTo(LANE_OFFSET, 3);
        expect(r.left).toBe(true);
      }
    }
  });

  it("wraps around the loop", () => {
    const a = carPose(LOOP, 1, 12.5);
    const b = carPose(LOOP, 1, 12.5 + perimeter(LOOP));
    expect(b.x).toBeCloseTo(a.x, 6);
    expect(b.z).toBeCloseTo(a.z, 6);
    expect(b.rotY).toBeCloseTo(a.rotY, 6);
  });

  it("faces the way it drives (model faces +x)", () => {
    const p = carPose(LOOP, 1, 10);
    const q = carPose(LOOP, 1, 10.5);
    const dx = q.x - p.x;
    const dz = q.z - p.z;
    // Rotating +x by rotY around y gives (cos, -sin).
    expect(Math.cos(p.rotY) * dx + -Math.sin(p.rotY) * dz).toBeGreaterThan(0.49);
  });
});

describe("makeTraffic", () => {
  it("has 40 cars on desktop and 16 on phones", () => {
    expect(makeTraffic("full")).toHaveLength(40);
    expect(makeTraffic("lite")).toHaveLength(16);
  });

  it("is deterministic", () => {
    expect(makeTraffic("full")).toEqual(makeTraffic("full"));
  });

  it("uses real car models, including taxis", () => {
    const cars = makeTraffic("full");
    for (const c of cars) if (c.model !== "bus") expect(KIT[c.model].file).toBe("cars");
    expect(cars.some((c) => c.model === "taxi")).toBe(true);
  });

  it("includes buses and the emergency services", () => {
    const models = new Set(makeTraffic("full").map((c) => c.model));
    for (const m of ["bus", "police", "ambulance", "firetruck"]) expect(models.has(m as never)).toBe(true);
  });

  it("spaces cars in the same lane at least 2 apart", () => {
    const cars = makeTraffic("full");
    const lanes = new Map<string, number[]>();
    for (const c of cars) {
      const k = `${c.loop.cx},${c.loop.cz},${c.loop.hx},${c.loop.hz},${c.dir}`;
      lanes.set(k, [...(lanes.get(k) ?? []), c.offset]);
      expect(cars.filter((o) => `${o.loop.cx},${o.loop.cz},${o.loop.hx},${o.loop.hz},${o.dir}` === k).every((o) => o.speed === c.speed)).toBe(true);
    }
    for (const [k, offs] of lanes) {
      const P = perimeter(cars.find((c) => `${c.loop.cx},${c.loop.cz},${c.loop.hx},${c.loop.hz},${c.dir}` === k)!.loop);
      const sorted = [...offs].sort((a, b) => a - b);
      for (let i = 0; i < sorted.length; i++) {
        const gap = i + 1 < sorted.length ? sorted[i + 1] - sorted[i] : sorted[0] + P - sorted[i];
        expect(gap).toBeGreaterThanOrEqual(2);
      }
    }
  });

  it("keeps phone loops inside the phone city, apart from the highway", () => {
    for (const c of makeTraffic("lite")) {
      if (c.loop.cz + c.loop.hz <= -33.5 + 1e-6 && c.loop.cz - c.loop.hz < -60) continue; // highway
      expect(Math.abs(c.loop.cx) + c.loop.hx).toBeLessThanOrEqual(57);
      expect(Math.abs(c.loop.cz) + c.loop.hz).toBeLessThanOrEqual(33.5);
    }
  });
});

describe("motorcycles", () => {
  it("has 30 on desktop and 12 on phones", () => {
    expect(makeBikes("full")).toHaveLength(30);
    expect(makeBikes("lite")).toHaveLength(12);
  });

  it("keeps left, near the kerb and clear of the cars' line", () => {
    const loop: Loop = { cx: 0, cz: 0, hx: 31, hz: 7.5 };
    for (const dir of [1, -1] as const) {
      for (let s = 3; s < perimeter(loop); s += 7.1) {
        const p = carPose(loop, dir, s, BIKE_OFFSET);
        if (Math.abs(Math.abs(p.x) - loop.hx) < 2.5 && Math.abs(Math.abs(p.z) - loop.hz) < 2.5) continue;
        const r = sideOf(loop, dir, s, BIKE_OFFSET);
        expect(r.left).toBe(true);
        expect(r.dist).toBeCloseTo(BIKE_OFFSET, 3);
        // A car is about 0.57 wide on the lane centre; a bike 0.2 wide on its line.
        expect(BIKE_OFFSET - 0.1 - (LANE_OFFSET + 0.57 / 2)).toBeGreaterThan(0.05);
        expect(BIKE_OFFSET + 0.1).toBeLessThan(1.5); // still on the road
      }
    }
  });

  it("is deterministic", () => {
    expect(makeBikes("full")).toEqual(makeBikes("full"));
  });
});
