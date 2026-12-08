import type { YearData } from "@/lib/skyline/types";
import { isSkylineError, type SkylineErrorCode } from "@/lib/github/errors";

type Deps = {
  fetchYear: (login: string, year: number, today: string) => Promise<YearData>;
  today: () => string;
  login: string;
};

const STATUS: Record<SkylineErrorCode, number> = {
  NO_TOKEN: 500,
  BAD_TOKEN: 500,
  RATE_LIMITED: 429,
  NOT_FOUND: 404,
  UPSTREAM: 502,
};

/** GET /api/skyline?year=YYYY → YearData. Built as a factory so it can be tested without module mocks. */
export function createSkylineHandler({ fetchYear, today, login }: Deps) {
  return async function GET(request: Request): Promise<Response> {
    const raw = new URL(request.url).searchParams.get("year") ?? "";
    const now = today();
    const year = /^\d{4}$/.test(raw) ? Number(raw) : NaN;
    if (!Number.isInteger(year) || year < 2008 || year > Number(now.slice(0, 4))) {
      return Response.json({ error: "BAD_YEAR" }, { status: 400 });
    }
    try {
      const data = await fetchYear(login, year, now);
      return Response.json(data, { headers: { "Cache-Control": "s-maxage=3600, stale-while-revalidate=86400" } });
    } catch (e) {
      const code: SkylineErrorCode = isSkylineError(e) ? e.code : "UPSTREAM";
      return Response.json({ error: code }, { status: STATUS[code] });
    }
  };
}
