import { describe, expect, it } from "vitest";
import { clampToMap, keyRole, keyStep, MAP_BOUNDS, VIEW_LIMITS } from "@/lib/camera/explore";

const none = { forward: false, back: false, left: false, right: false, fast: false };

describe("explore camera", () => {
  it("keeps the look-at point on the map, which includes KLIA and Sepang", () => {
    expect(clampToMap(500, -500)).toEqual({ x: MAP_BOUNDS.maxX, z: MAP_BOUNDS.minZ });
    expect(clampToMap(-45, -112)).toEqual({ x: -45, z: -112 }); // KLIA runway
    expect(clampToMap(45, -100)).toEqual({ x: 45, z: -100 }); // Sepang
  });

  it("lets Explore zoom closer and further than Board, and pan", () => {
    expect(VIEW_LIMITS.explore.minDistance).toBeLessThan(VIEW_LIMITS.board.minDistance);
    expect(VIEW_LIMITS.explore.pan).toBe(true);
    expect(VIEW_LIMITS.board.pan).toBe(false);
    expect(VIEW_LIMITS.explore.maxPolar).toBeLessThan(Math.PI / 2); // never under the ground
  });

  it("maps WASD and the arrows", () => {
    expect(keyRole("KeyW")).toBe("forward");
    expect(keyRole("ArrowLeft")).toBe("left");
    expect(keyRole("ShiftLeft")).toBe("fast");
    expect(keyRole("KeyX")).toBeNull();
  });

  it("moves along the ground the way the camera faces", () => {
    // Looking toward -z (into the city from the front).
    const f = keyStep({ ...none, forward: true }, 0, -1, 10, 1);
    expect(f.dx).toBeCloseTo(0, 6);
    expect(f.dz).toBeLessThan(0);
    const r = keyStep({ ...none, right: true }, 0, -1, 10, 1);
    expect(r.dx).toBeGreaterThan(0);
    expect(r.dz).toBeCloseTo(0, 6);
    expect(keyStep(none, 0, -1, 10, 1)).toEqual({ dx: 0, dz: 0 });
  });

  it("goes faster with Shift and from higher up, and the same speed on diagonals", () => {
    const slow = keyStep({ ...none, forward: true }, 1, 0, 10, 0.1);
    const fast = keyStep({ ...none, forward: true, fast: true }, 1, 0, 10, 0.1);
    const high = keyStep({ ...none, forward: true }, 1, 0, 100, 0.1);
    expect(fast.dx).toBeGreaterThan(slow.dx);
    expect(high.dx).toBeGreaterThan(slow.dx);
    const diag = keyStep({ ...none, forward: true, right: true }, 1, 0, 10, 0.1);
    expect(Math.hypot(diag.dx, diag.dz)).toBeCloseTo(Math.hypot(slow.dx, slow.dz), 6);
  });
});
