"use client";

import type { Weather } from "@/lib/env/klTime";

const LABEL: Record<Weather, string> = { auto: "⛅ Auto", clear: "☀ Clear", storm: "⛈ Storm" };

/** Auto follows KL's afternoon thunderstorms (in KL time); Clear and Storm force the weather. */
export function WeatherToggle({ value, onChange }: { value: Weather; onChange: (w: Weather) => void }) {
  return (
    <div role="group" aria-label="Weather" className="flex rounded-full border border-current/15 p-1 text-xs backdrop-blur">
      {(["auto", "clear", "storm"] as const).map((w) => (
        <button
          key={w}
          type="button"
          aria-pressed={value === w}
          onClick={() => onChange(w)}
          className={`rounded-full px-3 py-1.5 transition-colors ${value === w ? "bg-current/15 font-medium" : "opacity-60 hover:opacity-100"}`}
        >
          {LABEL[w]}
        </button>
      ))}
    </div>
  );
}
