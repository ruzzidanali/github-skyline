import { CITY } from "@/config";
import type { CityPlan, Density, Rect } from "./generate";
import { mulberry32, pick } from "./random";
import type { Loop } from "./traffic";

/**
 * People: walkers on the pavements, strollers in the parks, a crowd circling the board on its
 * plaza, and little groups standing and chatting. Pure, so it can be tested.
 */

/** People walking a loop keep this far left of its line, so those going the other way pass. */
export const WALK_OFFSET = 0.12;
export const SHIRTS = ["#E4513F", "#2F6FB3", "#F3C443", "#3FA27A", "#FFFFFF", "#22252A", "#F28A3A", "#C9A7D8", "#7FB7E0", "#F08C7E"] as const;
export const PANTS = ["#2B3A55", "#3E4349", "#6B5B4A", "#1F2328", "#8A8F96"] as const;
/** Multipliers over the base skin colour, light to dark. */
export const SKINS = ["#FFFFFF", "#E2C6AE", "#BE987C", "#93705A"] as const;

/** What someone is standing on, which sets their height above the city floor. */
export type Ground = "pavement" | "plaza" | "park";
export type Walker = { loop: Loop; dir: 1 | -1; offset: number; speed: number; shirt: string; pants: string; skin: string; phase: number; ground: Ground };
export type Stander = { x: number; z: number; rotY: number; shirt: string; pants: string; skin: string; ground: Ground };

const loopIn = (r: Rect, inset: number): Loop => ({ cx: r.x, cz: r.z, hx: r.w / 2 - inset, hz: r.d / 2 - inset });

export function makePeople(plan: CityPlan, density: Density): { walkers: Walker[]; standers: Stander[] } {
  const rng = mulberry32(CITY.seed + 3);
  const counts = density === "full" ? { pavement: 160, plaza: 30, park: 30, groups: 14 } : { pavement: 60, plaza: 16, park: 14, groups: 6 };
  const look = () => ({ shirt: pick(rng, SHIRTS), pants: pick(rng, PANTS), skin: pick(rng, SKINS) });
  const person = () => ({ ...look(), phase: rng() * Math.PI * 2 });
  const walkers: Walker[] = [];
  const add = (loops: Loop[], n: number, ground: Ground) => {
    for (let i = 0; i < n && loops.length; i++) {
      const loop = loops[Math.floor(rng() * loops.length)];
      walkers.push({ loop, dir: rng() < 0.5 ? 1 : -1, offset: rng() * 4 * (loop.hx + loop.hz), speed: 0.35 + rng() * 0.25, ...person(), ground });
    }
  };
  // Pavements: the middle of the 0.6-wide strip round each block.
  add(plan.pavements.map((p) => loopIn(p, CITY.pavement / 2)), counts.pavement, "pavement");
  // Round the board, between the plinth and the plaza's lamps.
  add([{ cx: 0, cz: 0, hx: CITY.board.width / 2 + 0.75, hz: CITY.board.depth / 2 + 0.75 }], counts.plaza, "plaza");
  // Park paths.
  add(plan.parks.map((p) => loopIn(p, 1)), counts.park, "park");

  // Little groups chatting on the plaza and in the parks, facing each other.
  const standers: Stander[] = [];
  const spots: Rect[] = [{ x: 0, z: CITY.board.depth / 2 + 0.75, w: CITY.board.width - 4, d: 0.01 }, ...plan.parks.map((p) => ({ ...p, w: p.w - 3, d: p.d - 3 }))];
  for (let g = 0; g < counts.groups; g++) {
    const which = Math.floor(rng() * spots.length);
    const spot = spots[which];
    const cx = spot.x + (rng() - 0.5) * spot.w;
    const cz = spot.z + (rng() - 0.5) * spot.d;
    const size = 2 + Math.floor(rng() * 2);
    for (let k = 0; k < size; k++) {
      const a = (k / size) * Math.PI * 2 + rng() * 0.4;
      const x = cx + Math.cos(a) * 0.16;
      const z = cz + Math.sin(a) * 0.16;
      standers.push({ x, z, rotY: Math.atan2(cx - x, cz - z), ...look(), ground: which === 0 ? "plaza" : "park" });
    }
  }
  return { walkers, standers };
}
