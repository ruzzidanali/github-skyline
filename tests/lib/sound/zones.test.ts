import { describe, expect, it } from "vitest";
import { CHANNELS, mixFor, soundZones, ZOOM } from "@/lib/sound/zones";
import { generateCity } from "@/lib/city/generate";

const zones = soundZones("full");

describe("sound zones", () => {
  it("has a zone for every place sound", () => {
    for (const c of CHANNELS) expect(zones.some((z) => z.channel === c)).toBe(true);
  });

  it("plays only the city when zoomed out", () => {
    const m = mixFor({ x: -45, z: -100, distance: ZOOM.far + 10 }, zones);
    expect(m.city).toBe(1);
    for (const c of CHANNELS) expect(m[c]).toBe(0);
  });

  it("brings in the planes at KLIA and the F1 cars at Sepang when zoomed in", () => {
    const klia = mixFor({ x: -45, z: -100, distance: ZOOM.near }, zones);
    expect(klia.jet).toBeCloseTo(1, 6);
    expect(klia.f1).toBe(0);
    expect(klia.city).toBeCloseTo(0.3, 6);
    const sepang = mixFor({ x: 45, z: -100, distance: ZOOM.near }, zones);
    expect(sepang.f1).toBeCloseTo(1, 6);
    expect(sepang.jet).toBe(0);
  });

  it("plays the water by the waterfall, the siren by the hospital, birds in the parks", () => {
    const city = generateCity("full");
    const hospital = city.specials.find((s) => s.kind === "hospital")!;
    expect(mixFor({ x: hospital.x, z: hospital.z, distance: 10 }, zones).siren).toBeCloseTo(1, 6);
    const fountain = city.nature.fountains[0];
    expect(mixFor({ x: fountain.x, z: fountain.z, distance: 10 }, zones).water).toBeCloseTo(1, 6);
    const park = city.parks[0];
    expect(mixFor({ x: park.x, z: park.z, distance: 10 }, zones).birds).toBeGreaterThan(0.5);
  });

  it("fades smoothly with distance and zoom", () => {
    const a = mixFor({ x: -45, z: -100, distance: 30 }, zones).jet;
    const b = mixFor({ x: -45, z: -100, distance: 45 }, zones).jet;
    expect(a).toBeGreaterThan(b);
    expect(b).toBeGreaterThan(0);
    const edge = mixFor({ x: -45 + 40, z: -100, distance: ZOOM.near }, zones).jet;
    expect(edge).toBeGreaterThan(0);
    expect(edge).toBeLessThan(0.1);
  });
});
