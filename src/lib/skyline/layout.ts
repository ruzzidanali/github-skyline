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
