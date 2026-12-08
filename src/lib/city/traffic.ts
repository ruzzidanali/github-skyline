import { CITY } from "@/config";
import type { KitName } from "./kit";
import type { Density } from "./generate";
import { mulberry32, pick } from "./random";
import { cityEdge, HIGHWAY_BOTTOM, HIGHWAY_HX } from "./outskirts";

/** A road centre line drawn as a rectangle: centre and half extents. */
export type Loop = { cx: number; cz: number; hx: number; hz: number };

/** dir 1 drives the outer lane clockwise (seen from above), -1 the inner lane the other way. */
/** Every vehicle the traffic uses: Kenney models, plus the code-made city bus. */
export type VehicleName = KitName | "bus";
export type Car = { loop: Loop; dir: 1 | -1; offset: number; speed: number; model: VehicleName };

/** Mostly private cars and taxis, with buses, vans, lorries, a rubbish truck and the emergency services. */
const MODELS: VehicleName[] = [
  "sedan", "sedan", "sedan", "suv", "suv", "hatchback-sports", "taxi", "taxi", "taxi",
  "bus", "bus", "van", "delivery", "truck", "garbage-truck", "police", "ambulance", "firetruck",
];
/** Vehicles with flashing roof lights (always on: they are on a call). */
export const FLASHERS: Partial<Record<VehicleName, { lights: [string, string]; height: number }>> = {
  police: { lights: ["#FF2D2D", "#2D6BFF"], height: 0.47 },
  ambulance: { lights: ["#FF2D2D", "#FFFFFF"], height: 0.71 },
  firetruck: { lights: ["#FF2D2D", "#FF2D2D"], height: 0.67 },
};

/** Distance from the road's centre line to the middle of a lane. */
export const LANE_OFFSET = CITY.road / 4;

export const perimeter = (l: Loop) => 4 * (l.hx + l.hz);

/** Point and direction at distance `u` along a rectangle, starting at its back-left corner going +x. */
function along(cx: number, cz: number, hx: number, hz: number, u: number) {
  const P = 4 * (hx + hz);
  u = ((u % P) + P) % P;
  if (u < 2 * hx) return { x: cx - hx + u, z: cz - hz, dx: 1, dz: 0 };
  u -= 2 * hx;
  if (u < 2 * hz) return { x: cx + hx, z: cz - hz + u, dx: 0, dz: 1 };
  u -= 2 * hz;
  if (u < 2 * hx) return { x: cx + hx - u, z: cz + hz, dx: -1, dz: 0 };
  u -= 2 * hx;
  return { x: cx - hx, z: cz + hz - u, dx: 0, dz: -1 };
}

/**
 * Where a car is after driving `s` (centre-line units) round `loop`.
 * Cars keep left, as in Malaysia: left of travel (dx, dz) is (dz, -dx), which is
 * the outside of the loop going clockwise and the inside going the other way.
 * `rotY` turns a model that faces +x to face the way it drives.
 */
export function carPose(loop: Loop, dir: 1 | -1, s: number, offset: number = LANE_OFFSET): { x: number; z: number; rotY: number } {
  const hx = loop.hx + dir * offset;
  const hz = loop.hz + dir * offset;
  const P = perimeter(loop);
  const t = (((s % P) + P) % P) / P; // fraction of the way round
  const laneP = 4 * (hx + hz);
  const p = dir === 1 ? along(loop.cx, loop.cz, hx, hz, t * laneP) : along(loop.cx, loop.cz, hx, hz, laneP - t * laneP);
  const dx = dir * p.dx;
  const dz = dir * p.dz;
  return { x: p.x, z: p.z, rotY: Math.atan2(-dz, dx) };
}

/** The loops cars drive: the ring road, the blocks either side, (desktop) a big outer loop, and the highway. */
export function trafficLoops(density: Density): Loop[] {
  const loops: Loop[] = [
    { cx: 0, cz: 0, hx: 31, hz: 7.5 },
    { cx: 44, cz: 0, hx: 13, hz: 20.5 },
    { cx: -44, cz: 0, hx: 13, hz: 20.5 },
  ];
  if (density === "full") loops.push({ cx: 0, cz: 0, hx: 70, hz: 33.5 });
  // The highway: down from the city's outer street to the outskirts and back.
  const edge = cityEdge(density);
  loops.push({ cx: 0, cz: (edge + HIGHWAY_BOTTOM) / 2, hx: HIGHWAY_HX, hz: (edge - HIGHWAY_BOTTOM) / 2 });
  return loops;
}

/** Cars spread evenly round each lane; every car in a lane shares its speed, so none catch up. */
export function makeTraffic(density: Density): Car[] {
  const rng = mulberry32(CITY.seed + 1);
  const lanes = trafficLoops(density).flatMap((loop) => [
    { loop, dir: 1 as const },
    { loop, dir: -1 as const },
  ]);
  const total = CITY.cars[density];
  const cars: Car[] = [];
  lanes.forEach((lane, i) => {
    const n = Math.floor(total / lanes.length) + (i < total % lanes.length ? 1 : 0);
    const P = perimeter(lane.loop);
    const phase = rng() * P;
    const speed = 2.2 + rng() * 1.4;
    for (let k = 0; k < n; k++) {
      cars.push({ ...lane, offset: (phase + (k * P) / n) % P, speed, model: pick(rng, MODELS) });
    }
  });
  return cars;
}

/** Motorcycles ride close to the kerb, clear of the cars in the middle of the lane. */
export const BIKE_OFFSET = 1.22;
export const BIKE_COLORS = ["#E4513F", "#2F6FB3", "#F3C443", "#3FA27A", "#FFFFFF", "#22252A", "#F28A3A", "#C9A7D8"] as const;

export type Bike = { loop: Loop; dir: 1 | -1; offset: number; speed: number; color: string };

/** Scooters spread round every lane, a little faster than the cars, each lane at one speed. */
export function makeBikes(density: Density): Bike[] {
  const rng = mulberry32(CITY.seed + 2);
  const lanes = trafficLoops(density).flatMap((loop) => [
    { loop, dir: 1 as const },
    { loop, dir: -1 as const },
  ]);
  const total = density === "full" ? 30 : 12;
  const bikes: Bike[] = [];
  lanes.forEach((lane, i) => {
    const n = Math.floor(total / lanes.length) + (i < total % lanes.length ? 1 : 0);
    const P = perimeter(lane.loop);
    const phase = rng() * P;
    const speed = 3.5 + rng() * 1.3;
    for (let k = 0; k < n; k++) bikes.push({ ...lane, offset: (phase + (k * P) / n) % P, speed, color: pick(rng, BIKE_COLORS) });
  });
  return bikes;
}
