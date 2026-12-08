import { CITY, CITY_PALETTE } from "@/config";
import { mulberry32, pick } from "./random";

export type Density = "full" | "lite";

/** Axis-aligned rectangle on the ground: centre and size. */
export type Rect = { x: number; z: number; w: number; d: number };

export type Building = Rect & {
  h: number;
  color: string;
  roof: "flat" | "pitched";
  roofColor: string;
  /** Casts a shadow (only near the board, to keep the shadow map sharp). */
  cast: boolean;
  /** Share of windows lit at night, 0..1. */
  activity: number;
};

export type Tree = { x: number; z: number; s: number };
export type Lamp = { x: number; z: number };
export type ParkedCar = { x: number; z: number; rot: number; color: string };

export type CityPlan = {
  plaza: Rect;
  roads: Rect[];
  markings: Rect[];
  pavements: Rect[];
  parks: Rect[];
  carparks: Rect[];
  buildings: Building[];
  trees: Tree[];
  lamps: Lamp[];
  parked: ParkedCar[];
  /** Ring road centre line, half extents. */
  ring: { hx: number; hz: number };
};

const HALF_ROAD = CITY.road / 2;
/** Ring road centre line: half a road outside a 1.5-wide plaza around the board. */
const RING = { hx: CITY.board.width / 2 + 1.5 + HALF_ROAD, hz: CITY.board.depth / 2 + 1.5 + HALF_ROAD };
const BLOCK = 13;
const INNER_X = [-RING.hx / 2, 0, RING.hx / 2];

/** Street centre lines for the chosen density. */
export function streetLines(density: Density): { xs: number[]; zs: number[] } {
  const ext = CITY.extent[density];
  const xs = [...INNER_X];
  const zs: number[] = [];
  for (let k = 0; RING.hx + k * BLOCK <= ext.x + 1e-6; k++) xs.push(RING.hx + k * BLOCK, -(RING.hx + k * BLOCK));
  for (let k = 0; RING.hz + k * BLOCK <= ext.z + 1e-6; k++) zs.push(RING.hz + k * BLOCK, -(RING.hz + k * BLOCK));
  return { xs: xs.sort((a, b) => a - b), zs: zs.sort((a, b) => a - b) };
}

const insideRing = (x: number, z: number) => Math.abs(x) < RING.hx - 1e-6 && Math.abs(z) < RING.hz - 1e-6;
const inset = (r: Rect, by: number): Rect => ({ x: r.x, z: r.z, w: r.w - 2 * by, d: r.d - 2 * by });
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

type Kind = "shophouse" | "houses" | "offices" | "park" | "carpark";
const NEAR_WEIGHTS: [Kind, number][] = [["shophouse", 0.4], ["houses", 0.25], ["park", 0.2], ["carpark", 0.15]];
const FAR_WEIGHTS: [Kind, number][] = [["offices", 0.45], ["shophouse", 0.2], ["houses", 0.1], ["park", 0.15], ["carpark", 0.1]];

function weighted(rng: () => number, table: [Kind, number][]): Kind {
  let r = rng();
  for (const [k, w] of table) if ((r -= w) < 0) return k;
  return table[table.length - 1][0];
}

/** The whole city around the board, the same on every call. */
export function generateCity(density: Density): CityPlan {
  const rng = mulberry32(CITY.seed);
  const { xs, zs } = streetLines(density);
  const plan: CityPlan = {
    plaza: { x: 0, z: 0, w: 2 * (RING.hx - HALF_ROAD), d: 2 * (RING.hz - HALF_ROAD) },
    roads: [],
    markings: [],
    pavements: [],
    parks: [],
    carparks: [],
    buildings: [],
    trees: [],
    lamps: [],
    parked: [],
    ring: { ...RING },
  };

  // Roads: one rectangle per segment between crossings, skipping the plaza.
  const addSegment = (vertical: boolean, line: number, a: number, b: number) => {
    const mid = (a + b) / 2;
    if (vertical ? insideRing(line, mid) : insideRing(mid, line)) return;
    const len = b - a;
    plan.roads.push(vertical ? { x: line, z: mid, w: CITY.road, d: len + CITY.road } : { x: mid, z: line, w: len + CITY.road, d: CITY.road });
    for (let t = a + HALF_ROAD + 1; t + 0.8 <= b - HALF_ROAD - 0.5; t += 2) {
      const c = t + 0.4;
      plan.markings.push(vertical ? { x: line, z: c, w: 0.12, d: 0.8 } : { x: c, z: line, w: 0.8, d: 0.12 });
    }
  };
  for (const x of xs) for (let i = 0; i + 1 < zs.length; i++) addSegment(true, x, zs[i], zs[i + 1]);
  for (const z of zs) for (let i = 0; i + 1 < xs.length; i++) addSegment(false, z, xs[i], xs[i + 1]);

  // Blocks: the cells between street lines.
  for (let i = 0; i + 1 < xs.length; i++) {
    for (let j = 0; j + 1 < zs.length; j++) {
      const [x0, x1, z0, z1] = [xs[i], xs[i + 1], zs[j], zs[j + 1]];
      const cell: Rect = { x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0 };
      if (insideRing(cell.x, cell.z)) continue;
      const pavement = inset(cell, HALF_ROAD);
      plan.pavements.push(pavement);
      const lot = inset(pavement, CITY.pavement);
      const near = x0 >= -(RING.hx + BLOCK) - 1e-6 && x1 <= RING.hx + BLOCK + 1e-6 && z0 >= -(RING.hz + BLOCK) - 1e-6 && z1 <= RING.hz + BLOCK + 1e-6;
      const dist = Math.max(Math.abs(cell.x) - RING.hx, Math.abs(cell.z) - RING.hz);
      const cap = near ? CITY.nearCap : CITY.nearCap + (CITY.maxHeight - CITY.nearCap) * clamp01((dist - 6) / 46);
      fillBlock(plan, rng, lot, weighted(rng, near ? NEAR_WEIGHTS : FAR_WEIGHTS), cap, near);
    }
  }

  // Street lamps around the plaza edge, framing the board.
  const lx = plan.plaza.w / 2 - 0.4;
  const lz = plan.plaza.d / 2 - 0.4;
  for (let x = -lx; x <= lx + 1e-6; x += (2 * lx) / 10) plan.lamps.push({ x, z: -lz }, { x, z: lz });
  for (const z of [-lz / 2, lz / 2]) plan.lamps.push({ x: -lx, z }, { x: lx, z });

  return plan;
}

function building(rng: () => number, r: Rect, h: number, roof: Building["roof"], cast: boolean): Building {
  return {
    ...r,
    h: Math.round(h * 100) / 100,
    color: pick(rng, CITY_PALETTE.facades),
    roof,
    roofColor: pick(rng, CITY_PALETTE.roofs),
    cast,
    activity: 0.3 + rng() * 0.25,
  };
}

function fillBlock(plan: CityPlan, rng: () => number, lot: Rect, kind: Kind, cap: number, near: boolean) {
  const long = lot.w >= lot.d ? "x" : "z";
  const L = long === "x" ? lot.w : lot.d;
  const S = long === "x" ? lot.d : lot.w;
  const at = (u: number, v: number, lu: number, lv: number): Rect =>
    long === "x" ? { x: lot.x + u, z: lot.z + v, w: lu, d: lv } : { x: lot.x + v, z: lot.z + u, w: lv, d: lu };

  if (kind === "shophouse") {
    // Two back-to-back rows of narrow units facing the streets, a service lane between.
    const unit = 1.6;
    const n = Math.floor(L / unit);
    const depth = Math.min(3.2, S / 2 - 0.4);
    for (const side of [-1, 1]) {
      for (let k = 0; k < n; k++) {
        const u = -L / 2 + unit * (k + 0.5) + (L - n * unit) / 2;
        const h = Math.min(cap, 1.1 + Math.floor(rng() * 3) * 0.45);
        plan.buildings.push(building(rng, at(u, side * (S / 2 - depth / 2), unit - 0.06, depth), h, "flat", near));
      }
    }
  } else if (kind === "houses") {
    const step = 2.6;
    const nu = Math.floor(L / step);
    const nv = Math.floor(S / step);
    for (let a = 0; a < nu; a++) {
      for (let b = 0; b < nv; b++) {
        const u = -((nu - 1) * step) / 2 + a * step;
        const v = -((nv - 1) * step) / 2 + b * step;
        if (rng() < 0.18) {
          plan.trees.push({ x: lot.x + (long === "x" ? u : v), z: lot.z + (long === "x" ? v : u), s: 0.8 + rng() * 0.4 });
          continue;
        }
        plan.buildings.push(building(rng, at(u, v, 1.7, 1.5), Math.min(cap, 0.9 + rng() * 0.3), "pitched", near));
      }
    }
  } else if (kind === "offices") {
    const parts = 1 + Math.floor(rng() * 4); // 1..4 towers
    const cols = parts >= 2 ? 2 : 1;
    const rows = parts >= 3 ? 2 : 1;
    const cw = lot.w / cols;
    const cd = lot.d / rows;
    for (let a = 0; a < cols; a++) {
      for (let b = 0; b < rows; b++) {
        const r: Rect = { x: lot.x - lot.w / 2 + cw * (a + 0.5), z: lot.z - lot.d / 2 + cd * (b + 0.5), w: cw - 1.6, d: cd - 1.6 };
        plan.buildings.push(building(rng, r, Math.max(1.5, cap * (0.45 + rng() * 0.55)), "flat", near));
      }
    }
  } else if (kind === "park") {
    plan.parks.push(lot);
    const n = Math.round((lot.w * lot.d) / 7);
    for (let k = 0; k < n; k++) {
      plan.trees.push({ x: lot.x + (rng() - 0.5) * (lot.w - 1), z: lot.z + (rng() - 0.5) * (lot.d - 1), s: 0.7 + rng() * 0.6 });
    }
  } else {
    plan.carparks.push(lot);
    for (const v of [-S / 4, S / 4]) {
      for (let u = -L / 2 + 0.8; u <= L / 2 - 0.8; u += 1.0) {
        if (rng() < 0.4) continue;
        const p = at(u, v, 0, 0);
        plan.parked.push({ x: p.x, z: p.z, rot: long === "x" ? Math.PI / 2 : 0, color: pick(rng, CITY_PALETTE.cars) });
      }
    }
  }
}
