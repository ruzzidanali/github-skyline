import { describe, expect, it } from "vitest";
import { isNight, klClockLabel, klDay, klHours, rainAt, rainTarget, stormFor, sunAt, SUNRISE, SUNSET } from "@/lib/env/klTime";

describe("KL clock", () => {
  it("is UTC+8 with no daylight saving", () => {
    expect(klHours(new Date("2026-12-08T09:05:00Z"))).toBeCloseTo(17 + 5 / 60, 6);
    expect(klHours(new Date("2026-06-08T20:30:00Z"))).toBeCloseTo(4.5, 6);
    expect(klClockLabel(17 + 5 / 60)).toBe("17:05");
  });

  it("changes day at KL midnight, not UTC midnight", () => {
    expect(klDay(new Date("2026-12-08T15:59:00Z"))).toBe(klDay(new Date("2026-12-08T00:00:00Z")));
    expect(klDay(new Date("2026-12-08T16:01:00Z"))).toBe(klDay(new Date("2026-12-08T00:00:00Z")) + 1);
  });
});

describe("sun", () => {
  it("is up between sunrise and sunset, highest at midday", () => {
    expect(sunAt(SUNRISE).elevation).toBeCloseTo(0, 6);
    expect(sunAt(SUNSET).elevation).toBeCloseTo(0, 6);
    expect(sunAt((SUNRISE + SUNSET) / 2).elevation).toBeCloseTo(1, 6);
    expect(sunAt(2).elevation).toBeLessThan(0);
  });

  it("rises in the east (+x) and sets in the west (−x)", () => {
    expect(sunAt(8).dir[0]).toBeGreaterThan(0.5);
    expect(sunAt(18.5).dir[0]).toBeLessThan(-0.5);
    for (const h of [8, 12, 18.5]) expect(Math.hypot(...sunAt(h).dir)).toBeCloseTo(1, 6);
  });

  it("glows golden around sunrise and sunset only", () => {
    expect(sunAt(SUNSET).golden).toBeCloseTo(1, 6);
    expect(sunAt(13).golden).toBe(0);
  });

  it("turns the lights on after sunset", () => {
    expect(isNight(12)).toBe(false);
    expect(isNight(SUNSET + 0.5)).toBe(true);
    expect(isNight(3)).toBe(true);
  });
});

describe("afternoon storms", () => {
  const days = Array.from({ length: 400 }, (_, i) => 20_000 + i);

  it("come on roughly 3 days in 5, in the afternoon, for 1–2 hours", () => {
    const storms = days.map(stormFor).filter(Boolean) as { start: number; end: number }[];
    expect(storms.length / days.length).toBeGreaterThan(0.5);
    expect(storms.length / days.length).toBeLessThan(0.7);
    for (const s of storms) {
      expect(s.start).toBeGreaterThanOrEqual(14.5);
      expect(s.start).toBeLessThanOrEqual(16.5);
      expect(s.end - s.start).toBeGreaterThanOrEqual(1);
      expect(s.end - s.start).toBeLessThanOrEqual(2);
    }
  });

  it("ramps rain in and out, and is dry in the morning", () => {
    const day = days.find((d) => stormFor(d))!;
    const s = stormFor(day)!;
    expect(rainAt(day, 9)).toBe(0);
    expect(rainAt(day, s.start + 0.05)).toBeGreaterThan(0);
    expect(rainAt(day, s.start + 0.05)).toBeLessThan(1);
    expect(rainAt(day, (s.start + s.end) / 2)).toBe(1);
    expect(stormFor(day)).toEqual(s); // the same for everyone, all day
  });

  it("follows the weather setting", () => {
    const day = days.find((d) => stormFor(d))!;
    const mid = (stormFor(day)!.start + stormFor(day)!.end) / 2;
    expect(rainTarget("storm", false, day, 9)).toBe(1);
    expect(rainTarget("clear", true, day, mid)).toBe(0);
    expect(rainTarget("auto", true, day, mid)).toBe(1);
    expect(rainTarget("auto", false, day, mid)).toBe(0); // only KL time follows the forecast
  });
});
