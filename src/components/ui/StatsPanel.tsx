import { formatDay } from "@/lib/skyline/dates";
import type { LanguageShare, Stats } from "@/lib/skyline/types";

type Props = { stats: Stats; languages: LanguageShare[]; year: number };

const plural = (n: number, word: string) => `${n.toLocaleString()} ${word}${n === 1 ? "" : "s"}`;

export function StatsPanel({ stats, languages, year }: Props) {
  const rows: [string, string][] = [
    ["Total", stats.total.toLocaleString()],
    ["Active days", stats.activeDays.toLocaleString()],
    ["Longest streak", plural(stats.longestStreak, "day")],
  ];
  if (stats.currentStreak !== null) rows.push(["Current streak", plural(stats.currentStreak, "day")]);
  rows.push(["Best day", stats.bestDay ? `${formatDay(stats.bestDay.date)} · ${stats.bestDay.count}` : "—"]);
  rows.push(["Busiest day", stats.busiestWeekday ?? "—"]);

  return (
    <section aria-label={`${year} in numbers`} className="w-72 rounded-2xl border border-current/10 bg-plinth/80 p-5 text-ink backdrop-blur">
      <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-muted">{year} in numbers</p>
      <dl className="mt-3 divide-y divide-ink/10">
        {rows.map(([label, value]) => (
          <div key={label} className="flex items-baseline justify-between py-2 text-sm">
            <dt className="text-muted">{label}</dt>
            <dd className="font-mono tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      {languages.length > 0 && (
        <div className="mt-4">
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-muted">Languages</p>
          <div className="mt-2 flex h-2 overflow-hidden rounded-full bg-ink/5">
            {languages.map((l) => (
              <span key={l.name} style={{ width: `${l.share * 100}%`, background: l.color }} />
            ))}
          </div>
          <ul className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
            {languages.map((l) => (
              <li key={l.name} className="flex items-center gap-1.5">
                <span data-swatch className="h-2 w-2 rounded-full" style={{ background: l.color }} />
                {l.name}
                <span className="ml-auto font-mono text-muted">{Math.round(l.share * 100)}%</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
