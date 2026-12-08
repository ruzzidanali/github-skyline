/**
 * Paths that things move along: the Sepang racing line (a smooth closed spline) and the KLIA
 * flight loop (taxi, take-off, circuit, landing). Pure maths, so it can be tested.
 */

export type Pt = [number, number];

/** A closed path sampled densely, with the running length at each sample. */
export type PathData = { pts: Pt[]; len: number[]; total: number };

/** Closed Catmull-Rom spline through `points`, `per` samples per span. */
export function closedSpline(points: Pt[], per = 12): PathData {
  const n = points.length;
  const pts: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const p0 = points[(i - 1 + n) % n];
    const p1 = points[i];
    const p2 = points[(i + 1) % n];
    const p3 = points[(i + 2) % n];
    for (let k = 0; k < per; k++) {
      const t = k / per;
      const t2 = t * t;
      const t3 = t2 * t;
      const f = (a: number, b: number, c: number, d: number) =>
        0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      pts.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  const len = [0];
  for (let i = 1; i <= pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i % pts.length];
    len.push(len[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  return { pts, len, total: len[len.length - 1] };
}

/** rotY that turns a model facing +z to face direction (dx, dz). */
const yawOf = (dx: number, dz: number) => Math.atan2(dx, dz);

/** Position and heading `s` along a closed path (wraps). Models face +z. */
export function trackPose(path: PathData, s: number): { x: number; z: number; rotY: number } {
  const { pts, len, total } = path;
  const d = ((s % total) + total) % total;
  let lo = 0;
  let hi = len.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (len[mid] <= d) lo = mid;
    else hi = mid;
  }
  const a = pts[lo];
  const b = pts[(lo + 1) % pts.length];
  const t = (d - len[lo]) / Math.max(1e-9, len[lo + 1] - len[lo]);
  return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, rotY: yawOf(b[0] - a[0], b[1] - a[1]) };
}

// ---------------------------------------------------------------------------------------------
// KLIA flight loop

/** Runway and taxiway lines (z) and ends (x). The runway runs along +x. */
export const KLIA_LINES = { runwayZ: -112, taxiZ: -107.5, runwayStart: -74, runwayEnd: -14 } as const;
export const FLIGHT_CEILING = 10;

type Sample = { x: number; y: number; z: number; v: number };
export type FlightPath = { pts: Sample[]; time: number[]; total: number };

/**
 * One continuous loop: taxi west, turn onto the runway, take-off roll, climb, a wide circuit
 * beyond the airport, approach, landing, roll-out, and turn off back onto the taxiway.
 * Speeds are in scene units per second.
 */
export function flightPath(): FlightPath {
  const { runwayZ, taxiZ } = KLIA_LINES;
  const half = (runwayZ - taxiZ) / 2; // negative: the runway is further south
  const pts: Sample[] = [];
  const line = (x0: number, z0: number, y0: number, v0: number, x1: number, z1: number, y1: number, v1: number, n: number) => {
    for (let i = 0; i < n; i++) {
      const t = i / n;
      pts.push({ x: x0 + (x1 - x0) * t, y: y0 + (y1 - y0) * t, z: z0 + (z1 - z0) * t, v: v0 + (v1 - v0) * t });
    }
  };
  /** Half circle around (cx, cz) from angle a0 to a1, radius r. */
  const arc = (cx: number, cz: number, r: number, a0: number, a1: number, y0: number, y1: number, v: number, n: number) => {
    for (let i = 0; i < n; i++) {
      const t = i / n;
      const a = a0 + (a1 - a0) * t;
      pts.push({ x: cx + Math.cos(a) * r, y: y0 + (y1 - y0) * t, z: cz + Math.sin(a) * r, v });
    }
  };
  const r = Math.abs(half);
  const midZ = (runwayZ + taxiZ) / 2;
  // 1. Taxi west along the taxiway.
  line(-30, taxiZ, 0, 1.6, -72, taxiZ, 0, 1.6, 30);
  // 2. U-turn onto the runway, facing east (+x).
  arc(-72, midZ, r, Math.PI / 2, (3 * Math.PI) / 2, 0, 0, 1.2, 10);
  // 3. Take-off roll, accelerating.
  line(-72, runwayZ, 0, 1.5, -40, runwayZ, 0, 12, 30);
  // 4. Climb out.
  line(-40, runwayZ, 0, 12, -5, runwayZ, 6, 12, 20);
  // 5. Climbing turn away from the city, round to head west.
  arc(-5, runwayZ - 18, 18, Math.PI / 2, -Math.PI / 2, 6, 9, 12, 30);
  // 6. Downwind leg.
  line(-5, runwayZ - 36, 9, 12, -110, runwayZ - 36, 9, 12, 30);
  // 7. Descending turn back toward the runway.
  arc(-110, runwayZ - 18, 18, -Math.PI / 2, -(3 * Math.PI) / 2, 9, 5, 11, 30);
  // 8. Final approach to touchdown.
  line(-110, runwayZ, 5, 11, -72, runwayZ, 0, 9, 25);
  // 9. Landing roll, slowing.
  line(-72, runwayZ, 0, 9, -30, runwayZ, 0, 1.6, 30);
  // 10. Turn off the runway onto the taxiway, facing west again.
  arc(-30, midZ, r, -Math.PI / 2, Math.PI / 2, 0, 0, 1.2, 10);

  const time = [0];
  for (let i = 1; i <= pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i % pts.length];
    const d = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
    time.push(time[i - 1] + d / Math.max(0.1, (a.v + b.v) / 2));
  }
  return { pts, time, total: time[time.length - 1] };
}

export type FlightPose = { x: number; y: number; z: number; yaw: number; pitch: number; roll: number };

/** Where a plane is `t` seconds into its loop (wraps). Models face +z. */
export function flightPose(path: FlightPath, t: number): FlightPose {
  const { pts, time, total } = path;
  const d = ((t % total) + total) % total;
  let lo = 0;
  let hi = time.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (time[mid] <= d) lo = mid;
    else hi = mid;
  }
  const n = pts.length;
  const a = pts[lo];
  const b = pts[(lo + 1) % n];
  const c = pts[(lo + 2) % n];
  const f = (d - time[lo]) / Math.max(1e-9, time[lo + 1] - time[lo]);
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const dy = b.y - a.y;
  const yaw = yawOf(dx, dz);
  const nextYaw = yawOf(c.x - b.x, c.z - b.z);
  let turn = nextYaw - yaw;
  if (turn > Math.PI) turn -= Math.PI * 2;
  if (turn < -Math.PI) turn += Math.PI * 2;
  const airborne = a.y > 0.05 || b.y > 0.05;
  return {
    x: a.x + dx * f,
    y: a.y + dy * f,
    z: a.z + dz * f,
    yaw,
    pitch: Math.atan2(dy, Math.hypot(dx, dz)),
    // Bank into turns in the air only.
    roll: airborne ? Math.max(-0.5, Math.min(0.5, -turn * 4)) : 0,
  };
}
