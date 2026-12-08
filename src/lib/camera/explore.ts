/**
 * Free-roam ("Explore") camera maths: how far the camera may wander, and how the keyboard
 * moves it. Pure, so it can be tested.
 */

/** The whole map: the city, the board and the southern outskirts (KLIA, Sepang). */
export const MAP_BOUNDS = { minX: -125, maxX: 125, minZ: -135, maxZ: 70 } as const;

/** Zoom and tilt limits for each view. */
export const VIEW_LIMITS = {
  board: { minDistance: 10, maxPolar: Math.PI * 0.45, pan: false },
  explore: { minDistance: 2.5, maxDistance: 320, maxPolar: Math.PI * 0.49, pan: true },
} as const;

export type View = keyof typeof VIEW_LIMITS;

/** Keep a point (the spot the camera looks at) inside the map. */
export function clampToMap(x: number, z: number): { x: number; z: number } {
  return {
    x: Math.min(MAP_BOUNDS.maxX, Math.max(MAP_BOUNDS.minX, x)),
    z: Math.min(MAP_BOUNDS.maxZ, Math.max(MAP_BOUNDS.minZ, z)),
  };
}

export type Keys = { forward: boolean; back: boolean; left: boolean; right: boolean; fast: boolean };

/** Which movement a key stands for (WASD and the arrow keys; Shift to go faster). */
export function keyRole(code: string): keyof Keys | null {
  switch (code) {
    case "KeyW":
    case "ArrowUp":
      return "forward";
    case "KeyS":
    case "ArrowDown":
      return "back";
    case "KeyA":
    case "ArrowLeft":
      return "left";
    case "KeyD":
    case "ArrowRight":
      return "right";
    case "ShiftLeft":
    case "ShiftRight":
      return "fast";
    default:
      return null;
  }
}

/**
 * Ground movement for one frame. `fx, fz` is the camera's viewing direction (any length); the
 * step is along the ground, scaled by how far the camera is from what it looks at, so moving
 * feels the same at street level and from high above.
 */
export function keyStep(keys: Keys, fx: number, fz: number, distance: number, dt: number): { dx: number; dz: number } {
  const len = Math.hypot(fx, fz);
  if (len < 1e-6) return { dx: 0, dz: 0 };
  const ux = fx / len;
  const uz = fz / len;
  // Right of the viewing direction on the ground.
  const rx = -uz;
  const rz = ux;
  const ahead = (keys.forward ? 1 : 0) - (keys.back ? 1 : 0);
  const side = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  if (!ahead && !side) return { dx: 0, dz: 0 };
  const norm = Math.hypot(ahead, side);
  const speed = Math.max(4, distance * 0.9) * (keys.fast ? 2.5 : 1) * dt;
  return { dx: ((ux * ahead + rx * side) / norm) * speed, dz: ((uz * ahead + rz * side) / norm) * speed };
}
