import { formatDay } from "@/lib/skyline/dates";
import type { Day } from "@/lib/skyline/types";

/** Follows the cursor (x/y in page pixels). */
export function Tooltip({ day, x, y }: { day: Day | null; x: number; y: number }) {
  if (!day) return null;
  const label = `${formatDay(day.date)} · ${day.count} contribution${day.count === 1 ? "" : "s"}`;
  return (
    <div
      role="tooltip"
      className="pointer-events-none fixed z-20 -translate-x-1/2 rounded-full bg-ink px-3 py-1.5 font-mono text-xs text-paper shadow-lg"
      style={{ left: x, top: y - 18, transform: "translate(-50%, -100%)" }}
    >
      {label}
    </div>
  );
}
