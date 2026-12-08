import { generateCity, type Density } from "@/lib/city/generate";
import { linesFor } from "@/lib/city/rail";

/**
 * Where the city's sounds come from, and how loud each is for what you're looking at.
 * Zoomed out you hear the city as a whole; zoom in on a place and its own sound takes over.
 */

export type Channel = "jet" | "f1" | "water" | "siren" | "birds" | "train";
export const CHANNELS: Channel[] = ["jet", "f1", "water", "siren", "birds", "train"];
export type Zone = { channel: Channel; x: number; z: number; r: number };
export type Mix = Record<Channel, number> & { city: number };

/** What the camera looks at, and how far away it is. Written by the camera every frame. */
export const listener = { x: 0, z: 0, distance: 65 };

/** Fully "zoomed in" at this distance or closer; the places fall silent from this far out. */
export const ZOOM = { near: 14, far: 60 } as const;

export function soundZones(density: Density): Zone[] {
  const city = generateCity(density);
  // KLIA and Sepang (see lib/city/outskirts).
  const zones: Zone[] = [
    { channel: "jet", x: -45, z: -100, r: 45 },
    { channel: "f1", x: 45, z: -100, r: 38 },
  ];
  const hill = city.nature.hills.reduce((a, b) => (b.h > a.h ? b : a));
  zones.push({ channel: "water", x: hill.x, z: hill.z + hill.r, r: 14 });
  for (const f of city.nature.fountains) zones.push({ channel: "water", x: f.x, z: f.z, r: 10 });
  for (const s of city.specials) if (s.kind === "hospital") zones.push({ channel: "siren", x: s.x, z: s.z, r: 13 });
  for (const p of city.parks) zones.push({ channel: "birds", x: p.x, z: p.z, r: Math.max(p.w, p.d) / 2 + 3 });
  for (const line of linesFor(density)) for (const [x, z] of line.stations) zones.push({ channel: "train", x, z, r: 9 });
  return zones;
}

const smooth = (v: number) => {
  const t = Math.min(1, Math.max(0, v));
  return t * t * (3 - 2 * t);
};

/** How loud each sound should be (0–1) for this listener. */
export function mixFor(l: { x: number; z: number; distance: number }, zones: Zone[]): Mix {
  const zoom = smooth((ZOOM.far - l.distance) / (ZOOM.far - ZOOM.near));
  const mix = { jet: 0, f1: 0, water: 0, siren: 0, birds: 0, train: 0, city: 1 } as Mix;
  for (const z of zones) {
    const near = smooth(1 - Math.hypot(l.x - z.x, l.z - z.z) / z.r);
    mix[z.channel] = Math.max(mix[z.channel], near * zoom);
  }
  const local = Math.max(...CHANNELS.map((c) => mix[c]));
  mix.city = 1 - 0.7 * local;
  return mix;
}
