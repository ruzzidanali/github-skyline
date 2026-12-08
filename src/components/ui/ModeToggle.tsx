"use client";

export type Mode = "studio" | "night";

export function ModeToggle({ value, onChange }: { value: Mode; onChange: (m: Mode) => void }) {
  return (
    <div role="group" aria-label="Lighting" className="flex rounded-full border border-current/15 p-1 text-xs backdrop-blur">
      {(["studio", "night"] as const).map((m) => (
        <button
          key={m}
          type="button"
          aria-pressed={value === m}
          onClick={() => onChange(m)}
          className={`rounded-full px-3 py-1.5 capitalize transition-colors ${value === m ? "bg-current/15 font-medium" : "opacity-60 hover:opacity-100"}`}
        >
          {m === "studio" ? "☀ Studio" : "☾ Night"}
        </button>
      ))}
    </div>
  );
}
