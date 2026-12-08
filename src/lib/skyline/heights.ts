import { SCENE } from "@/config";
import type { Day } from "./types";

/**
 * The count that maps to full height: the 95th percentile of active days
 * (nearest rank), so one enormous day can't flatten everything else. Minimum 1.
 */
export function scaleMax(days: Day[]): number {
  const active = days.map((d) => d.count).filter((c) => c > 0).sort((a, b) => a - b);
  if (!active.length) return 1;
  const rank = Math.ceil(0.95 * active.length) - 1;
  return Math.max(1, active[rank]);
}

/** Building height in scene units. Square root keeps small days visible. */
export function heightFor(count: number, max: number): number {
  if (count <= 0) return SCENE.minHeight;
  const m = Math.max(1, max);
  return 0.4 + (SCENE.maxHeight - 0.4) * Math.sqrt(Math.min(count, m) / m);
}
