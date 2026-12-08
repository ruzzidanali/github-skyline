"use client";

type Props = { years: number[]; value: number; loading: boolean; onChange: (year: number) => void };

export function YearTimeline({ years, value, loading, onChange }: Props) {
  return (
    <nav aria-label="Year" className="flex items-center gap-1 rounded-full border border-ink/10 bg-plinth/85 p-1 backdrop-blur">
      {years.map((y) => {
        const active = y === value;
        return (
          <button
            key={y}
            type="button"
            aria-pressed={active}
            disabled={loading}
            onClick={() => !active && onChange(y)}
            className={`rounded-full px-3.5 py-1.5 font-mono text-xs tabular-nums transition-colors disabled:cursor-wait ${
              active ? "bg-ink text-paper" : "text-muted hover:text-ink"
            } ${loading && !active ? "opacity-50" : ""}`}
          >
            {y}
          </button>
        );
      })}
    </nav>
  );
}
