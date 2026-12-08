import { CITY, CITY_PALETTE } from "@/config";
import { KIT, type KitName } from "./kit";
import { mulberry32, pick } from "./random";
import { KL_TOWER_HILL } from "./landmarks";

export type Density = "full" | "lite";

/** Axis-aligned rectangle on the ground: centre and size. */
export type Rect = { x: number; z: number; w: number; d: number };

/** One Kenney model placed in the city. Its front (+z) is turned by `rotY` toward a street. */
export type KitItem = { model: KitName; x: number; z: number; rotY: number; scale: number; tint?: string };

/** Soft paint colours for shop and house walls (multiplied over the kit's own colours). */
export const WALL_TINTS = ["#FFFFFF", "#FFE6CC", "#D9F2E6", "#FFF3BF", "#D8EAF9", "#FFDCD5", "#EBE2F7", "#E8F3D2"] as const;

export type SpecialKind = "school" | "mall" | "mosque" | "hospital";
/** A code-made building filling a lot; `rotY` turns its front (+z). */
export type Special = Rect & { kind: SpecialKind; rotY: number };

export type LandmarkKind = "klcc" | "merdeka118" | "trx" | "kltower";
/** A landmark standing at (x, z), on the ground or on a hill of height `base`. Its lot is `lot`. */
export type Landmark = { kind: LandmarkKind; x: number; z: number; base: number; lot: Rect };

export type Hill = { x: number; z: number; r: number; h: number };
export type Waterfall = { x: number; z: number; top: number; width: number };
export type Lamp = { x: number; z: number };

export type CityPlan = {
  plaza: Rect;
  roads: Rect[];
  markings: Rect[];
  pavements: Rect[];
  parks: Rect[];
  carparks: Rect[];
  /** Landmark grounds: paved courtyards under the landmarks. */
  courts: Rect[];
  kit: KitItem[];
  specials: Special[];
  landmarks: Landmark[];
  nature: { hills: Hill[]; lakes: Rect[]; waterfall: Waterfall; fountains: { x: number; z: number }[] };
  lamps: Lamp[];
  /** Ring road centre line, half extents. */
  ring: { hx: number; hz: number };
};

const HALF_ROAD = CITY.road / 2;
/** Ring road centre line: half a road outside a 1.5-wide plaza around the board. */
const RING = { hx: CITY.board.width / 2 + 1.5 + HALF_ROAD, hz: CITY.board.depth / 2 + 1.5 + HALF_ROAD };
const BLOCK = 13;
const INNER_X = [-RING.hx / 2, 0, RING.hx / 2];

/** Scales that make each family of kit models fit our blocks. */
export const KIT_SCALE = { shop: 1.15, house: 1.0, tower: 1.0, tree: 1.8, car: 0.38 } as const;

/** Rows of the city by z-centre of their cells. */
const ROW = { cbd: -(RING.hz + BLOCK * 1.5), behind: -(RING.hz + BLOCK / 2), front: RING.hz + BLOCK / 2 };

/**
 * What stands where, keyed by the cell's x-centre. The landmarks and the waterfall line the row
 * just behind the board, so the camera sees them over it; the specials face the board from the front.
 */
const LANDMARK_CELLS: Record<string, LandmarkKind> = { "-37.5": "kltower", "-7.75": "klcc", "23.25": "merdeka118", "37.5": "trx" };
const SPECIAL_CELLS: Record<string, SpecialKind> = { "-37.5": "school", "-23.25": "hospital", "23.25": "mall", "37.5": "mosque" };
const WATERFALL_CELL = "-50.5";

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
const key = (v: number) => String(Math.round(v * 100) / 100);
const near = (a: number, b: number) => Math.abs(a - b) < 1e-6;

/** Footprint of a kit item on the ground (rotations are multiples of 90°). */
export function kitFootprint(it: KitItem): Rect {
  const [w, , d] = KIT[it.model].size;
  const turned = Math.abs(Math.sin(it.rotY)) > 0.5;
  return { x: it.x, z: it.z, w: (turned ? d : w) * it.scale, d: (turned ? w : d) * it.scale };
}

export const kitHeight = (it: KitItem) => KIT[it.model].size[1] * it.scale;

/** rotY that turns a model's front (+z) to face direction (dx, dz). */
export const facing = (dx: number, dz: number) => Math.atan2(dx, dz);

type Kind = "shops" | "houses" | "towers" | "park" | "carpark";
const NEAR_WEIGHTS: [Kind, number][] = [["shops", 0.45], ["houses", 0.33], ["park", 0.15], ["carpark", 0.07]];
const FAR_WEIGHTS: [Kind, number][] = [["towers", 0.4], ["shops", 0.25], ["houses", 0.17], ["park", 0.12], ["carpark", 0.06]];

function weighted(rng: () => number, table: [Kind, number][]): Kind {
  let r = rng();
  for (const [k, w] of table) if ((r -= w) < 0) return k;
  return table[table.length - 1][0];
}

const SHOPS: KitName[] = ["building-a", "building-b", "building-c", "building-d", "building-e", "building-f", "building-g", "building-h"];
const HOUSES: KitName[] = ["building-type-a", "building-type-b", "building-type-c", "building-type-d", "building-type-f", "building-type-k", "building-type-m", "building-type-o", "building-type-t"];
const TOWERS: KitName[] = ["building-skyscraper-a", "building-skyscraper-b", "building-skyscraper-c", "building-skyscraper-e"];
const LOW_TOWERS: KitName[] = "abcdefghijklm".split("").map((c) => `low-detail-building-${c}` as KitName);
const TREES: KitName[] = ["tree-large", "tree-small"];
export const PARKED: KitName[] = ["sedan", "taxi", "suv", "van", "hatchback-sports"];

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
    courts: [],
    kit: [],
    specials: [],
    landmarks: [],
    nature: { hills: [], lakes: [], waterfall: { x: 0, z: 0, top: 0, width: 0 }, fountains: [] },
    lamps: [],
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
      const isNear = x0 >= -(RING.hx + BLOCK) - 1e-6 && x1 <= RING.hx + BLOCK + 1e-6 && z0 >= -(RING.hz + BLOCK) - 1e-6 && z1 <= RING.hz + BLOCK + 1e-6;
      const cap = isNear ? CITY.nearCap : CITY.maxHeight;
      const cx = key(cell.x);

      if (near(cell.z, ROW.behind) && LANDMARK_CELLS[cx]) addLandmark(plan, rng, lot, LANDMARK_CELLS[cx]);
      else if (near(cell.z, ROW.behind) && cx === WATERFALL_CELL) addWaterfall(plan, rng, lot);
      else if (near(cell.z, ROW.front) && SPECIAL_CELLS[cx]) plan.specials.push({ ...lot, kind: SPECIAL_CELLS[cx], rotY: 0 });
      // The row behind the landmarks is the business district: office towers only.
      else if (near(cell.z, ROW.cbd) && Math.abs(cell.x) <= RING.hx + BLOCK) fillBlock(plan, rng, lot, "towers", cap);
      else fillBlock(plan, rng, lot, weighted(rng, isNear ? NEAR_WEIGHTS : FAR_WEIGHTS), cap);
    }
  }

  // Street lamps around the plaza edge, framing the board.
  const lx = plan.plaza.w / 2 - 0.4;
  const lz = plan.plaza.d / 2 - 0.4;
  for (let x = -lx; x <= lx + 1e-6; x += (2 * lx) / 10) plan.lamps.push({ x, z: -lz }, { x, z: lz });
  for (const z of [-lz / 2, lz / 2]) plan.lamps.push({ x: -lx, z }, { x: lx, z });

  return plan;
}

function trees(plan: CityPlan, rng: () => number, area: Rect, count: number, avoid: Rect[] = []) {
  for (let k = 0, tries = 0; k < count && tries < count * 6; tries++) {
    const x = area.x + (rng() - 0.5) * (area.w - 0.8);
    const z = area.z + (rng() - 0.5) * (area.d - 0.8);
    if (avoid.some((r) => Math.abs(x - r.x) < r.w / 2 + 0.3 && Math.abs(z - r.z) < r.d / 2 + 0.3)) continue;
    plan.kit.push({ model: pick(rng, TREES), x, z, rotY: rng() * Math.PI * 2, scale: KIT_SCALE.tree * (0.8 + rng() * 0.4) });
    k++;
  }
}

function addLandmark(plan: CityPlan, rng: () => number, lot: Rect, kind: LandmarkKind) {
  if (kind === "kltower") {
    // Bukit Nanas: the tower stands on a forested hill.
    plan.courts.push(lot);
    const hill: Hill = { x: lot.x, z: lot.z, r: Math.min(lot.w, lot.d) / 2 - 0.3, h: KL_TOWER_HILL };
    plan.nature.hills.push(hill);
    plan.landmarks.push({ kind, x: lot.x, z: lot.z, base: hill.h, lot });
    trees(plan, rng, inset(lot, 0.6), 18, [{ x: lot.x, z: lot.z, w: 2, d: 2 }]);
    return;
  }
  if (kind === "klcc") {
    // KLCC Park: the towers at the back, the lake and its fountain in front.
    plan.parks.push(lot);
    const towers = { x: lot.x, z: lot.z - lot.d / 2 + 1.6 };
    plan.landmarks.push({ kind, ...towers, base: 0, lot });
    const lake: Rect = { x: lot.x, z: lot.z + 1.6, w: lot.w * 0.5, d: 2.4 };
    plan.nature.lakes.push(lake);
    plan.nature.fountains.push({ x: lake.x, z: lake.z });
    trees(plan, rng, { x: lot.x, z: lot.z + 1.4, w: lot.w, d: lot.d - 2.8 }, 22, [{ ...lake, w: lake.w + 0.8, d: lake.d + 0.8 }]);
    return;
  }
  plan.courts.push(lot);
  plan.landmarks.push({ kind, x: lot.x, z: lot.z - 0.6, base: 0, lot });
  trees(plan, rng, { x: lot.x, z: lot.z + lot.d / 2 - 1.2, w: lot.w, d: 1.6 }, 8);
  trees(plan, rng, { x: lot.x, z: lot.z - lot.d / 2 + 1.0, w: lot.w, d: 1.2 }, 6);
}

function addWaterfall(plan: CityPlan, rng: () => number, lot: Rect) {
  // A green hill at the back of the lot; water falls down its front into a lake.
  const hill: Hill = { x: lot.x, z: lot.z - lot.d / 2 + 3.2, r: 3.6, h: 2.4 };
  plan.nature.hills.push(hill);
  const lake: Rect = { x: lot.x, z: lot.z + lot.d / 2 - 2.2, w: lot.w - 1.6, d: 3.4 };
  plan.nature.lakes.push(lake);
  plan.nature.waterfall = { x: hill.x, z: hill.z + hill.r * 0.55, top: hill.h * 0.92, width: 1.1 };
  plan.parks.push(lot);
  trees(plan, rng, inset(lot, 0.4), 16, [lake, { x: hill.x, z: hill.z + hill.r * 0.6, w: 2.2, d: 2.4 }]);
}

function fillBlock(plan: CityPlan, rng: () => number, lot: Rect, kind: Kind, cap: number) {
  const alongX = lot.w >= lot.d;
  const L = alongX ? lot.w : lot.d;
  const S = alongX ? lot.d : lot.w;
  // (u along the long side, v across it) → world.
  const world = (u: number, v: number) => (alongX ? { x: lot.x + u, z: lot.z + v } : { x: lot.x + v, z: lot.z + u });
  const out = (side: number) => (alongX ? facing(0, side) : facing(side, 0));

  if (kind === "shops" || kind === "houses") {
    const models = kind === "shops" ? SHOPS : HOUSES;
    const scale = kind === "shops" ? KIT_SCALE.shop : KIT_SCALE.house;
    // A row along each long edge, fronts facing the street; back yards meet in the middle.
    for (const side of [-1, 1]) {
      let u = -L / 2 + 0.1;
      for (let guard = 0; guard < 40; guard++) {
        const model = pick(rng, models);
        const [w, h, d] = KIT[model].size;
        if (h * scale > cap) continue;
        if (u + w * scale > L / 2 - 0.1) break;
        if (d * scale > S / 2 - 0.2) continue;
        const pos = world(u + (w * scale) / 2, side * (S / 2 - (d * scale) / 2 - 0.1));
        plan.kit.push({ model, ...pos, rotY: out(side), scale, tint: pick(rng, WALL_TINTS) });
        u += w * scale + (kind === "houses" ? 0.35 + rng() * 0.3 : 0.05);
      }
    }
    // Rows along the short edges too, so the block is built up all the way round.
    const deep = Math.max(...models.map((mn) => KIT[mn].size[2])) * scale + 0.3;
    const outU = (side: number) => (alongX ? facing(side, 0) : facing(0, side));
    for (const side of [-1, 1]) {
      let v = -S / 2 + deep;
      for (let guard = 0; guard < 20; guard++) {
        const model = pick(rng, models);
        const [w, h, d] = KIT[model].size;
        if (h * scale > cap || d * scale > L / 2 - 0.2) continue;
        if (v + w * scale > S / 2 - deep) break;
        const pos = world(side * (L / 2 - (d * scale) / 2 - 0.1), v + (w * scale) / 2);
        plan.kit.push({ model, ...pos, rotY: outU(side), scale, tint: pick(rng, WALL_TINTS) });
        v += w * scale + (kind === "houses" ? 0.35 + rng() * 0.3 : 0.05);
      }
    }
    // Trees in the shared courtyard.
    const yard = alongX ? { x: lot.x, z: lot.z, w: L - 2 * deep, d: S - 2 * deep } : { x: lot.x, z: lot.z, w: S - 2 * deep, d: L - 2 * deep };
    if (yard.w > 1 && yard.d > 1) trees(plan, rng, yard, Math.round((yard.w * yard.d) / (kind === "houses" ? 5 : 9)));
  } else if (kind === "towers") {
    // Two or four towers on a plaza, each facing the nearer long street.
    const cols = 2;
    const rows = rng() < 0.5 ? 1 : 2;
    for (let a = 0; a < cols; a++) {
      for (let b = 0; b < rows; b++) {
        const tall = rng() < 0.6;
        const model = tall ? pick(rng, TOWERS) : pick(rng, LOW_TOWERS);
        const [w, h, d] = KIT[model].size;
        const fit = Math.min((L / cols - 1.2) / Math.max(w, d), (S / rows - 1.2) / Math.max(w, d));
        const scale = Math.min(tall ? KIT_SCALE.tower * 1.6 : 3, cap / h, fit);
        const u = -L / 2 + (L / cols) * (a + 0.5);
        const v = rows === 1 ? 0 : -S / 2 + (S / rows) * (b + 0.5);
        plan.kit.push({ model, ...world(u, v), rotY: out(v >= 0 ? 1 : -1), scale });
      }
    }
    trees(plan, rng, lot, 4, plan.kit.slice(-cols * rows).map(kitFootprint));
  } else if (kind === "park") {
    plan.parks.push(lot);
    trees(plan, rng, lot, Math.round((lot.w * lot.d) / 6));
  } else {
    plan.carparks.push(lot);
    for (const v of [-S / 4, S / 4]) {
      for (let u = -L / 2 + 0.6; u <= L / 2 - 0.6; u += 0.85) {
        if (rng() < 0.4) continue;
        const model = pick(rng, PARKED);
        // Nose-in bays: cars face across the lot.
        plan.kit.push({ model, ...world(u, v), rotY: out(v > 0 ? -1 : 1), scale: KIT_SCALE.car });
      }
    }
  }
}

/** Facade colours for code-made buildings, picked deterministically. */
export const facadeColor = (i: number) => CITY_PALETTE.facades[i % CITY_PALETTE.facades.length];
