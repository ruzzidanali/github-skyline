import { describe, expect, it } from "vitest";
import { makePeople, WALK_OFFSET } from "@/lib/city/people";
import { generateCity } from "@/lib/city/generate";
import { carPose } from "@/lib/city/traffic";
import { CITY } from "@/config";

describe("people", () => {
  for (const density of ["full", "lite"] as const) {
    const plan = generateCity(density);
    const { walkers, standers } = makePeople(plan, density);

    it(`(${density}) walk on pavements, park paths and the plaza, never on roads or into the board`, () => {
      // Only the roads near each walking loop can matter; find them once per loop.
      const near = new Map<object, typeof plan.roads>();
      for (const w of walkers) {
        if (!near.has(w.loop)) {
          const l = w.loop;
          near.set(l, plan.roads.filter((r) => Math.abs(r.x - l.cx) < r.w / 2 + l.hx + 1 && Math.abs(r.z - l.cz) < r.d / 2 + l.hz + 1));
        }
        const roads = near.get(w.loop)!;
        for (let s = 0; s < 40; s += 3.7) {
          const p = carPose(w.loop, w.dir, w.offset + s, WALK_OFFSET);
          for (const r of roads) {
            const inside = Math.abs(p.x - r.x) < r.w / 2 && Math.abs(p.z - r.z) < r.d / 2;
            expect(inside).toBe(false);
          }
          const onBoard = Math.abs(p.x) < CITY.board.width / 2 && Math.abs(p.z) < CITY.board.depth / 2;
          expect(onBoard).toBe(false);
        }
      }
    });

    it(`(${density}) has a crowd, with some round the board and some chatting`, () => {
      expect(walkers.length).toBe(density === "full" ? 220 : 90);
      expect(walkers.some((w) => w.loop.cx === 0 && w.loop.cz === 0 && w.loop.hx < 30)).toBe(true);
      expect(standers.length).toBeGreaterThan(density === "full" ? 25 : 10);
      for (const s of standers) expect(Math.abs(s.x) < CITY.board.width / 2 && Math.abs(s.z) < CITY.board.depth / 2).toBe(false);
    });
  }

  it("is deterministic and walks at a stroll", () => {
    const plan = generateCity("full");
    const a = makePeople(plan, "full");
    expect(makePeople(plan, "full")).toEqual(a);
    for (const w of a.walkers) {
      expect(w.speed).toBeGreaterThanOrEqual(0.35);
      expect(w.speed).toBeLessThanOrEqual(0.6);
    }
  });
});
