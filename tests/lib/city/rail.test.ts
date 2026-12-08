import { describe, expect, it } from "vitest";
import { carOnTrack, DECK_WIDTH, LINES, linesFor, nearestS, pillars, timetable, trackFor, trainS, TRAIN, viaduct } from "@/lib/city/rail";
import { trackPose } from "@/lib/city/paths";
import { generateCity, streetLines } from "@/lib/city/generate";

describe("viaducts", () => {
  for (const density of ["full", "lite"] as const) {
    it(`(${density}) stay over the streets, clear of every building lot`, () => {
      const lots = generateCity(density).pavements.map((p) => ({ ...p, w: p.w - 1.2, d: p.d - 1.2 }));
      for (const line of linesFor(density)) {
        for (const [x, z] of viaduct(line).pts) {
          for (const l of lots) {
            const dx = Math.max(0, Math.abs(x - l.x) - l.w / 2);
            const dz = Math.max(0, Math.abs(z - l.z) - l.d / 2);
            expect(Math.hypot(dx, dz)).toBeGreaterThan(DECK_WIDTH / 2);
          }
        }
      }
    });
  }

  it("runs the MRT on desktop only", () => {
    expect(linesFor("full").map((l) => l.name)).toEqual(["lrt", "mrt"]);
    expect(linesFor("lite").map((l) => l.name)).toEqual(["lrt"]);
  });

  it("puts stations on the line, mid-block, away from crossings", () => {
    const { xs, zs } = streetLines("full");
    for (const line of linesFor("full")) {
      const path = viaduct(line);
      for (const st of line.stations) {
        const p = trackPose(path, nearestS(path, st));
        expect(Math.hypot(p.x - st[0], p.z - st[1])).toBeLessThan(0.3);
        const alongX = Math.abs(Math.abs(st[1]) - line.hz) < 0.01;
        if (alongX) expect(Math.min(...xs.map((x) => Math.abs(st[0] - x)))).toBeGreaterThan(3);
        else expect(Math.min(...zs.map((z) => Math.abs(st[1] - z)))).toBeGreaterThan(3);
      }
    }
  });

  it("keeps pillars out of the street crossings", () => {
    const { xs, zs } = streetLines("full");
    const ps = pillars(LINES.lrt, "full");
    expect(ps.length).toBeGreaterThan(20);
    for (const [x, z] of ps) {
      const nearCross = xs.some((cx) => Math.abs(x - cx) < 2.4) && zs.some((cz) => Math.abs(z - cz) < 2.4);
      expect(nearCross).toBe(false);
    }
  });
});

describe("trains", () => {
  const line = LINES.lrt;
  const track = trackFor(line, 1);
  const tt = timetable(track, line);

  it("stops at every station for the dwell time", () => {
    for (let i = 0, t = 0; i < tt.stops.length; i++) {
      expect(trainS(tt, t + 0.1)).toBeCloseTo(tt.stops[0 + i] % tt.total, 6);
      expect(trainS(tt, t + TRAIN.dwell - 0.1)).toBeCloseTo(tt.stops[i] % tt.total, 6);
      const next = i + 1 < tt.stops.length ? tt.stops[i + 1] : tt.stops[0] + tt.total;
      // Skip to the next stop: dwell plus the run.
      let r = TRAIN.dwell;
      while (Math.abs(((trainS(tt, t + r) - (next % tt.total)) + tt.total) % tt.total) > 1e-6 && r < 200) r += 0.01;
      t += r;
    }
  });

  it("only moves forward, smoothly, including across the loop's wrap", () => {
    let prev = trainS(tt, 0);
    for (let t = 0.02; t < tt.cycle * 2; t += 0.02) {
      const s = trainS(tt, t);
      const step = (s - prev + tt.total) % tt.total;
      expect(step).toBeGreaterThanOrEqual(-1e-9);
      expect(step).toBeLessThan(TRAIN.vmax * 0.02 + 1e-6);
      prev = s;
    }
  });

  it("keeps its cars one behind another", () => {
    const s = tt.stops[1];
    const a = carOnTrack(track, line, s, 0);
    const b = carOnTrack(track, line, s, 1);
    expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeCloseTo(line.carLength + 0.08, 1);
  });

  it("runs each direction on its own track, keeping left", () => {
    const out = trackFor(line, 1);
    const inn = trackFor(line, -1);
    const p = trackPose(out, 5);
    const q = trackPose(inn, inn.total - 5);
    expect(Math.abs(p.z - q.z)).toBeCloseTo(0.68, 1);
    // Outside track runs +x along the top: its left (−z) is the outside. Inside runs −x.
    expect(Math.sin(p.rotY)).toBeGreaterThan(0.9);
    expect(Math.sin(trackPose(inn, 5).rotY)).toBeLessThan(-0.9);
  });
});
