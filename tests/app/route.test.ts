import { expect, test, vi } from "vitest";
import { createSkylineHandler } from "@/lib/api/skylineHandler";
import { SkylineError } from "@/lib/github/errors";
import { makeYear } from "../helpers";

const req = (q: string) => new Request(`https://x.test/api/skyline?${q}`);
const handler = (fetchYear = vi.fn().mockResolvedValue(makeYear(2025, () => 1))) =>
  createSkylineHandler({ fetchYear, today: () => "2026-12-08", login: "ruzzidanali" });

test.each(["year=abc", "year=2099", "year=2007", "year=2025.5", ""])("bad year (%s) → 400 BAD_YEAR", async (q) => {
  const res = await handler()(req(q));
  expect(res.status).toBe(400);
  expect(await res.json()).toEqual({ error: "BAD_YEAR" });
});

test("success → 200 YearData with cache header", async () => {
  const f = vi.fn().mockResolvedValue(makeYear(2025, () => 1));
  const res = await handler(f)(req("year=2025"));
  expect(res.status).toBe(200);
  expect(res.headers.get("Cache-Control")).toBe("s-maxage=3600, stale-while-revalidate=86400");
  expect((await res.json()).year).toBe(2025);
  expect(f).toHaveBeenCalledWith("ruzzidanali", 2025, "2026-12-08");
});

test.each([
  ["NO_TOKEN", 500],
  ["BAD_TOKEN", 500],
  ["RATE_LIMITED", 429],
  ["NOT_FOUND", 404],
  ["UPSTREAM", 502],
] as const)("%s → %i", async (code, status) => {
  const res = await handler(vi.fn().mockRejectedValue(new SkylineError(code)))(req("year=2026"));
  expect(res.status).toBe(status);
  expect(await res.json()).toEqual({ error: code });
});

test("unknown error → 502 UPSTREAM", async () => {
  const res = await handler(vi.fn().mockRejectedValue(new Error("boom")))(req("year=2026"));
  expect(res.status).toBe(502);
});
