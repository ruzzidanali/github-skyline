import { describe, expect, it } from "vitest";
import { bus, motorcycle, stairTower, station, trainCar } from "@/lib/city/vehicles";
import { bounds, type MeshData } from "@/lib/city/mesh";
import { DECK_Y } from "@/lib/city/rail";

function wellFormed(m: MeshData) {
  expect(m.positions.length % 9).toBe(0);
  expect(m.positions.length).toBeGreaterThan(0);
  for (let i = 0; i < m.normals.length; i += 3) expect(Math.hypot(m.normals[i], m.normals[i + 1], m.normals[i + 2])).toBeCloseTo(1, 4);
}

describe("vehicles", () => {
  it("builds train cars of the given length, on their bogies", () => {
    for (const nose of [false, true]) {
      const m = trainCar(1.6, "#D93A34", nose);
      wellFormed(m);
      const b = bounds(m);
      expect(b.min[1]).toBeCloseTo(0, 4);
      expect(b.max[2] - b.min[2]).toBeLessThanOrEqual(1.6 + 1e-6);
      expect(b.max[0] - b.min[0]).toBeLessThanOrEqual(0.63);
    }
  });

  it("builds a station that fits over the street (3 wide)", () => {
    const m = station(5);
    wellFormed(m);
    const b = bounds(m);
    expect(b.max[0] - b.min[0]).toBeLessThanOrEqual(3);
    const t = stairTower(DECK_Y);
    wellFormed(t);
    expect(bounds(t).max[1]).toBeGreaterThan(DECK_Y);
  });

  it("builds a scooter with its rider, small enough to filter past cars", () => {
    const m = motorcycle();
    wellFormed(m);
    const b = bounds(m);
    expect(b.min[1]).toBeCloseTo(0, 3);
    expect(b.max[0] - b.min[0]).toBeLessThanOrEqual(0.27);
    expect(b.max[2] - b.min[2]).toBeLessThan(0.5);
    expect(b.max[1]).toBeLessThan(0.65);
  });

  it("builds a bus that fits a lane and faces +z", () => {
    const m = bus();
    wellFormed(m);
    const b = bounds(m);
    expect(b.min[1]).toBeCloseTo(0, 4);
    expect(b.max[0] - b.min[0]).toBeLessThanOrEqual(0.64);
    expect(b.max[2] - b.min[2]).toBeLessThanOrEqual(2.32);
  });
});

describe("people figures", () => {
  it("stand about 0.42 tall, in parts that fit together at the hip", async () => {
    const { personTop, personHead, personLeg, HIP } = await import("@/lib/city/figures");
    for (const m of [personTop(), personHead(), personLeg()]) wellFormed(m);
    expect(bounds(personHead()).max[1]).toBeGreaterThan(0.4);
    expect(bounds(personHead()).max[1]).toBeLessThan(0.45);
    expect(bounds(personLeg()).min[1]).toBeCloseTo(-HIP, 4);
    expect(bounds(personTop()).min[1]).toBeGreaterThanOrEqual(HIP - 0.001);
  });
});
