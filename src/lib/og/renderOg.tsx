import { ImageResponse } from "next/og";
import type { YearData } from "@/lib/skyline/types";

export const OG_SIZE = { width: 1200, height: 630 };

type Deps = {
  fetchYear: (login: string, year: number, today: string) => Promise<YearData>;
  today: () => string;
  login: string;
};

/** The busiest day of each week column, for a front-elevation silhouette. */
export function weeklyPeaks(year: YearData): number[] {
  const peaks = new Array<number>(year.weeks).fill(0);
  for (const d of year.days) peaks[d.week] = Math.max(peaks[d.week], d.count);
  return peaks;
}

export async function renderOgImage({ fetchYear, today, login }: Deps): Promise<ImageResponse> {
  const now = today();
  const yearNum = Number(now.slice(0, 4));
  let year: YearData | null = null;
  try {
    year = await fetchYear(login, yearNum, now);
  } catch {
    year = null; // fall back to a plain title card
  }
  const peaks = year ? weeklyPeaks(year) : [];
  const top = Math.max(1, ...peaks);

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#E9E6E0", padding: 64, color: "#1B1B19" }}>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 26, letterSpacing: 4, color: "#7A766E" }}>
          <span>GITHUB SKYLINE</span>
          <span>@{login.toUpperCase()}</span>
        </div>
        <div style={{ display: "flex", alignItems: "flex-end", height: 300, gap: 4, padding: "0 8px", borderBottom: "14px solid #EDEAE4" }}>
          {peaks.map((p, i) => (
            <div key={i} style={{ flex: 1, height: p ? 24 + (276 * Math.sqrt(p)) / Math.sqrt(top) : 8, background: p ? "#F7F5F0" : "#E2DED6", boxShadow: "6px 0 0 rgba(0,0,0,0.06)" }} />
          ))}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
          <span style={{ fontSize: 120, fontWeight: 300, lineHeight: 1 }}>{yearNum}</span>
          <span style={{ fontSize: 34, color: "#7A766E" }}>
            {year ? `${year.total.toLocaleString()} contributions` : "A year of code, built as a model"}
          </span>
        </div>
      </div>
    ),
    OG_SIZE,
  );
}
