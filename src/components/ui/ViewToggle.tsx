"use client";

import type { View } from "@/lib/camera/explore";

/** Board keeps the camera on your contributions; Explore frees it to roam the whole map. */
export function ViewToggle({ value, onChange }: { value: View; onChange: (v: View) => void }) {
  return (
    <div role="group" aria-label="Camera" className="flex rounded-full border border-current/15 p-1 text-xs backdrop-blur">
      {(["board", "explore"] as const).map((v) => (
        <button
          key={v}
          type="button"
          aria-pressed={value === v}
          onClick={() => onChange(v)}
          className={`rounded-full px-3 py-1.5 transition-colors ${value === v ? "bg-current/15 font-medium" : "opacity-60 hover:opacity-100"}`}
        >
          {v === "board" ? "◎ Board" : "✥ Explore"}
        </button>
      ))}
    </div>
  );
}

/** How to move in Explore, shown while it is on. */
export function ExploreHint() {
  return (
    <p className="pointer-events-none rounded-full bg-current/5 px-4 py-2 text-center font-mono text-[11px] opacity-70 backdrop-blur">
      Drag to look · Right-drag or two fingers to move · Scroll or pinch to zoom · WASD / arrows to fly · Shift for speed
    </p>
  );
}
