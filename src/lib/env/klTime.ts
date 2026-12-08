import { mulberry32 } from "@/lib/city/random";

/**
 * Kuala Lumpur's day: the local clock (UTC+8, no daylight saving), the sun, and the afternoon
 * thunderstorms the city is known for. Pure, so it can be tested.
 */

const HOUR = 3_600_000;
/** Sunrise and sunset in KL barely move through the year: about 07:12 and 19:24. */
export const SUNRISE = 7.2;
export const SUNSET = 19.4;

/** Hours since local midnight in KL, with fractions (e.g. 17.5 is 17:30). */
export function klHours(date: Date): number {
  const h = (date.getTime() / HOUR + 8) % 24;
  return h < 0 ? h + 24 : h;
}

/** A number for the KL calendar day, so each day can have its own weather. */
export function klDay(date: Date): number {
  return Math.floor((date.getTime() / HOUR + 8) / 24);
}

/** "17:05" for the clock display. */
export function klClockLabel(hours: number): string {
  const h = Math.floor(hours);
  const m = Math.floor((hours - h) * 60 + 1e-6);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/** Street lights and windows come on a little after sunset and go off a little before sunrise. */
export const isNight = (hours: number) => hours < SUNRISE - 0.1 || hours > SUNSET + 0.25;

export type Sun = {
  /** Height of the sun: 1 overhead at noon, 0 on the horizon, negative below it. */
  elevation: number;
  /** Direction the light comes from, as a unit vector (x east, y up, z toward the viewer). */
  dir: [number, number, number];
  /** 0 in full day or deep night, 1 in the golden light around sunrise and sunset. */
  golden: number;
};

export function sunAt(hours: number): Sun {
  const day = (hours - SUNRISE) / (SUNSET - SUNRISE); // 0 at sunrise, 1 at sunset
  const elevation = Math.sin(Math.PI * day);
  // Rises in the east (+x), sets in the west (−x), kept a little to the front so the camera
  // sees the lit faces.
  const across = Math.cos(Math.PI * Math.min(1, Math.max(0, day)));
  const up = Math.max(0.12, elevation);
  const len = Math.hypot(across, up, 0.6);
  const toEdge = Math.min(Math.abs(hours - SUNRISE), Math.abs(hours - SUNSET));
  return { elevation, dir: [across / len, up / len, 0.6 / len], golden: Math.max(0, 1 - toEdge / 1.1) };
}

export type Storm = { start: number; end: number } | null;
/** Ramp time at the start and end of a storm, in hours (ten minutes). */
const RAMP = 1 / 6;

/** Most KL afternoons bring a thunderstorm: about 3 days in 5, starting 14:30–16:30, lasting 1–2 hours. */
export function stormFor(day: number): Storm {
  const rng = mulberry32(0x5eed + day);
  if (rng() > 0.6) return null;
  const start = 14.5 + rng() * 2;
  return { start, end: start + 1 + rng() };
}

/** How hard it is raining (0–1) at this time on this day. */
export function rainAt(day: number, hours: number): number {
  const s = stormFor(day);
  if (!s || hours <= s.start || hours >= s.end) return 0;
  return Math.min(1, (hours - s.start) / RAMP, (s.end - hours) / RAMP);
}

export type Weather = "auto" | "clear" | "storm";

/** The rain the scene should head toward, given the lighting mode and the weather setting. */
export function rainTarget(weather: Weather, live: boolean, day: number, hours: number): number {
  if (weather === "storm") return 1;
  if (weather === "clear" || !live) return 0;
  return rainAt(day, hours);
}
