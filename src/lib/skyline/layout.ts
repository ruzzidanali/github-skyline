import { SCENE } from "@/config";
import { heightFor, scaleMax } from "./heights";
import type { Day, YearData } from "./types";

export type TowerSlot = {
  key: string; // `${week}-${weekday}`: stable across years, used to morph
  x: number;
  z: number;
  height: number;
  day: Day;
};

export type CityLayout = { slots: TowerSlot[]; width: number; depth: number; max: number };

/**
 * Grid centred on the origin: x by week (January on the left), z by weekday
 * (Sunday at the back, Saturday at the front). The plinth always spans the
 * whole year so it keeps its size while the year is in progress.
 */
export function layoutCity(year: YearData): CityLayout {
  const max = scaleMax(year.days);
  const { pitch, padding } = SCENE;
  const slots = year.days.map((day) => ({
    key: `${day.week}-${day.weekday}`,
    x: (day.week - (year.weeks - 1) / 2) * pitch,
    z: (day.weekday - 3) * pitch,
    height: heightFor(day.count, max),
    day,
  }));
  return { slots, width: year.weeks * pitch + 2 * padding, depth: 7 * pitch + 2 * padding, max };
}

export type MorphEntry = { key: string; from: number; to: number; x: number; z: number; day: Day | null };

/**
 * Pairs buildings across two years by grid position. Positions only in `next`
 * grow from the plinth; positions only in `prev` sink into it and lose their day.
 * Next-year entries come first, in `next` order.
 */
export function morphTargets(prev: TowerSlot[], next: TowerSlot[]): MorphEntry[] {
  const before = new Map(prev.map((s) => [s.key, s]));
  const out: MorphEntry[] = next.map((s) => ({ key: s.key, from: before.get(s.key)?.height ?? 0, to: s.height, x: s.x, z: s.z, day: s.day }));
  const seen = new Set(next.map((s) => s.key));
  for (const s of prev) if (!seen.has(s.key)) out.push({ key: s.key, from: s.height, to: 0, x: s.x, z: s.z, day: null });
  return out;
}
