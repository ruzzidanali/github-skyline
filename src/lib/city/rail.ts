import type { Density } from "./generate";
import { streetLines } from "./generate";
import { trackPose, type PathData, type Pt } from "./paths";

/**
 * Elevated rail: the LRT and MRT loops on viaducts above the street centre lines, their
 * stations, and the trains' timetable. Pure maths, so it can be tested.
 */

export type LineName = "lrt" | "mrt";
export type Line = {
  name: LineName;
  /** Street centre-line rectangle the viaduct follows. */
  hx: number;
  hz: number;
  /** Mid-block spots for the four stations (on the top, right, bottom and left sides). */
  stations: Pt[];
  cars: number;
  carLength: number;
  stripe: string;
};

export const DECK_Y = 1.4;
export const DECK_WIDTH = 1.4;
export const CORNER = 3;
/** Each direction has its own track, this far from the viaduct's centre; trains keep left. */
export const TRACK_OFFSET = 0.34;
export const CAR_GAP = 0.08;
export const TRAIN = { vmax: 7, accel: 2.2, dwell: 3 } as const;

export const LINES: Record<LineName, Line> = {
  lrt: { name: "lrt", hx: 57, hz: 20.5, stations: [[7.75, -20.5], [57, 0], [-7.75, 20.5], [-57, 0]], cars: 2, carLength: 1.6, stripe: "#D93A34" },
  mrt: { name: "mrt", hx: 70, hz: 33.5, stations: [[7.75, -33.5], [70, 0], [-7.75, 33.5], [-70, 0]], cars: 3, carLength: 1.8, stripe: "#2E9E5B" },
};

export const linesFor = (density: Density): Line[] => (density === "full" ? [LINES.lrt, LINES.mrt] : [LINES.lrt]);

/** Points round a rectangle with rounded corners, starting at the middle of the top (−z) side, heading +x. */
export function roundedLoop(hx: number, hz: number, r: number, step = 0.5): Pt[] {
  const pts: Pt[] = [];
  const straight = (x0: number, z0: number, x1: number, z1: number) => {
    const n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / step));
    for (let i = 0; i < n; i++) pts.push([x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * i) / n]);
  };
  const arc = (cx: number, cz: number, a0: number) => {
    const n = Math.max(4, Math.round((r * Math.PI) / 2 / step));
    for (let i = 0; i < n; i++) {
      const a = a0 + ((i / n) * Math.PI) / 2;
      pts.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]);
    }
  };
  straight(0, -hz, hx - r, -hz);
  arc(hx - r, -hz + r, -Math.PI / 2);
  straight(hx, -hz + r, hx, hz - r);
  arc(hx - r, hz - r, 0);
  straight(hx - r, hz, -hx + r, hz);
  arc(-hx + r, hz - r, Math.PI / 2);
  straight(-hx, hz - r, -hx, -hz + r);
  arc(-hx + r, -hz + r, Math.PI);
  straight(-hx + r, -hz, 0, -hz);
  return pts;
}

export function polyPath(pts: Pt[]): PathData {
  const len = [0];
  for (let i = 1; i <= pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i % pts.length];
    len.push(len[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  return { pts, len, total: len[len.length - 1] };
}

/** The viaduct's centre line. */
export const viaduct = (line: Line): PathData => polyPath(roundedLoop(line.hx, line.hz, CORNER));

/**
 * The track one direction runs on. `dir` 1 runs the outside track the same way as the
 * viaduct's path (clockwise seen from above), −1 the inside track the other way: both keep left.
 */
export function trackFor(line: Line, dir: 1 | -1): PathData {
  const o = dir * TRACK_OFFSET;
  const pts = roundedLoop(line.hx + o, line.hz + o, CORNER + o);
  return polyPath(dir === 1 ? pts : [pts[0], ...pts.slice(1).reverse()]);
}

/** Distance along `path` of the sample nearest to a point. */
export function nearestS(path: PathData, [x, z]: Pt): number {
  let best = 0;
  let bestD = Infinity;
  path.pts.forEach((p, i) => {
    const d = Math.hypot(p[0] - x, p[1] - z);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  });
  return path.len[best];
}

/** Time to cover distance d from a stop to a stop: speed up, cruise, slow down. */
function runTime(d: number) {
  const { vmax: v, accel: a } = TRAIN;
  const dAcc = (v * v) / (2 * a);
  return d >= 2 * dAcc ? d / v + v / a : 2 * Math.sqrt(d / a);
}

/** Distance covered after time t of a run of length d. */
function runDistance(d: number, t: number) {
  const { vmax: v, accel: a } = TRAIN;
  const dAcc = (v * v) / (2 * a);
  if (d < 2 * dAcc) {
    const th = Math.sqrt(d / a);
    return t < th ? 0.5 * a * t * t : d - 0.5 * a * (2 * th - t) ** 2;
  }
  const tAcc = v / a;
  const tCruise = (d - 2 * dAcc) / v;
  if (t < tAcc) return 0.5 * a * t * t;
  if (t < tAcc + tCruise) return dAcc + v * (t - tAcc);
  const td = t - tAcc - tCruise;
  return dAcc + v * tCruise + v * td - 0.5 * a * td * td;
}

export type Timetable = { stops: number[]; total: number; cycle: number };

/** Station stops (distances along the track, ascending) and the time for one full loop. */
export function timetable(track: PathData, line: Line): Timetable {
  const stops = line.stations.map((p) => nearestS(track, p)).sort((a, b) => a - b);
  let cycle = 0;
  for (let i = 0; i < stops.length; i++) {
    const next = i + 1 < stops.length ? stops[i + 1] : stops[0] + track.total;
    cycle += TRAIN.dwell + runTime(next - stops[i]);
  }
  return { stops, total: track.total, cycle };
}

/** How far along the track the lead car's front is at time t (wraps), dwelling at each stop. */
export function trainS(tt: Timetable, t: number): number {
  let r = ((t % tt.cycle) + tt.cycle) % tt.cycle;
  const { stops, total } = tt;
  for (let i = 0; i < stops.length; i++) {
    const next = i + 1 < stops.length ? stops[i + 1] : stops[0] + total;
    const d = next - stops[i];
    if (r < TRAIN.dwell) return stops[i] % total;
    r -= TRAIN.dwell;
    const T = runTime(d);
    if (r < T) return (stops[i] + runDistance(d, r)) % total;
    r -= T;
  }
  return stops[0];
}

/** Centre and heading of car k (0 = lead) of a train whose front is at s. Models face +z. */
export function carOnTrack(track: PathData, line: Line, s: number, k: number) {
  return trackPose(track, s - line.carLength / 2 - k * (line.carLength + CAR_GAP));
}

/** Pillar spots along the viaduct, kept out of the street crossings underneath. */
export function pillars(line: Line, density: Density, every = 4): Pt[] {
  const path = viaduct(line);
  const { xs, zs } = streetLines(density);
  const out: Pt[] = [];
  for (let s = 1; s < path.total; s += every) {
    const p = trackPose(path, s);
    const onX = Math.abs(Math.abs(p.z) - line.hz) < 0.01; // running along an x street (constant z)
    const onZ = Math.abs(Math.abs(p.x) - line.hx) < 0.01;
    if (!onX && !onZ) continue; // no pillars on the curves
    const crossing = onX ? xs.some((x) => Math.abs(p.x - x) < 2.4) : zs.some((z) => Math.abs(p.z - z) < 2.4);
    if (!crossing) out.push([p.x, p.z]);
  }
  return out;
}
