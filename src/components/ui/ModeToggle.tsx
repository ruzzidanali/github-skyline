"use client";

export type Mode = "studio" | "night" | "live";

const LABEL: Record<Mode, string> = { studio: "☀ Studio", night: "☾ Night", live: "◷ KL time" };

/** Studio and Night are fixed lighting; KL time follows the real time of day in Kuala Lumpur. */
export function ModeToggle({ value, onChange }: { value: Mode; onChange: (m: Mode) => void }) {
  return (
    <div role="group" aria-label="Lighting" className="flex rounded-full border border-current/15 p-1 text-xs backdrop-blur">
      {(["studio", "night", "live"] as const).map((m) => (
        <button
          key={m}
          type="button"
          aria-pressed={value === m}
          onClick={() => onChange(m)}
          className={`rounded-full px-3 py-1.5 transition-colors ${value === m ? "bg-current/15 font-medium" : "opacity-60 hover:opacity-100"}`}
        >
          {LABEL[m]}
        </button>
      ))}
    </div>
  );
}
