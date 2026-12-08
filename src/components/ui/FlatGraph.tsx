import type { YearData } from "@/lib/skyline/types";
import { scaleMax } from "@/lib/skyline/heights";

const SHADES = ["#E2DED6", "#CFC9BE", "#B5AEA1", "#8F887B", "#5E584E"];

/** 2D fallback when WebGL is unavailable: the classic contribution grid in model-paper tones. */
export function FlatGraph({ year }: { year: YearData }) {
  const max = scaleMax(year.days);
  const shade = (count: number) =>
    count === 0 ? SHADES[0] : SHADES[Math.min(4, 1 + Math.floor((Math.min(count, max) / max) * 3.999))];

  return (
    <figure className="mx-auto w-full max-w-5xl px-6">
      <div className="overflow-x-auto pb-2">
        <div className="grid gap-[3px]" style={{ gridTemplateRows: "repeat(7, 1fr)" }}>
          {[0, 1, 2, 3, 4, 5, 6].map((weekday) => (
            <div key={weekday} data-row className="grid gap-[3px]" style={{ gridTemplateColumns: `repeat(${year.weeks}, 12px)` }}>
              {year.days
                .filter((d) => d.weekday === weekday)
                .map((d) => (
                  <span
                    key={d.date}
                    data-cell
                    title={`${d.date}: ${d.count}`}
                    className="block h-3 w-3 rounded-[2px]"
                    style={{ gridColumnStart: d.week + 1, background: shade(d.count) }}
                  />
                ))}
            </div>
          ))}
        </div>
      </div>
      <figcaption className="mt-4 font-mono text-sm text-muted">
        {`${year.total.toLocaleString()} contributions in ${year.year}`}
      </figcaption>
    </figure>
  );
}
