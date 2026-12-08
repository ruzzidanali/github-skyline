import { SCENE } from "@/config";
import { scaleXZ, band, cap, circle, emptyMesh, lathe, merge, prism, roundedRect, scaleRing, tri, twistBand, box, type MeshData, type Ring, type V3 } from "./mesh";

/**
 * Kuala Lumpur's icons, shrunk so that none is taller than the board's tallest tower but each
 * keeps its own proportions. Heights are to the tip of the spire or mast, from the ground.
 */
export const LANDMARK_HEIGHT = { merdeka118: 6, trx: 5.4, klcc: 5.2, kltower: 5 } as const;
/** KL Tower stands on Bukit Nanas; this much of its height is the hill. */
export const KL_TOWER_HILL = 0.9;

if (LANDMARK_HEIGHT.merdeka118 > SCENE.maxHeight) throw new Error("Landmarks must stay under the board's tallest tower");

const STEEL = "#C9CFD7";
const STEEL_DARK = "#9EA8B4";
const GLASS = "#7FA6C9";
const GLASS_DARK = "#5D84A8";

/**
 * The Petronas floor plan: an eight-pointed star (two overlapping squares) whose inner corners
 * are filled with arcs, giving the fluted outline. `R` is the radius to the star's points.
 */
export function petronasPlan(R: number, cx = 0, cz = 0): [number, number][] {
  const pts: [number, number][] = [];
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    pts.push([cx + Math.cos(a) * R, cz + Math.sin(a) * R]);
    for (let s = 1; s <= 3; s++) {
      const b = a + (s / 4) * (Math.PI / 4);
      const r = R * (0.84 + 0.04 * Math.sin((s / 4) * Math.PI)); // the arc bulges a little
      pts.push([cx + Math.cos(b) * r, cz + Math.sin(b) * r]);
    }
  }
  return pts;
}

/** One Petronas tower centred on (cx, 0, cz), `H` to the spire tip. */
function petronasTower(H: number, R: number, cx: number, bustleSide: number): MeshData {
  const m = emptyMesh();
  const plan = petronasPlan(R, cx, 0);
  // The shaft, in stainless-steel floor bands, then the setbacks that step in toward the top.
  const tiers: [number, number, number][] = [
    // [from (fraction of H), to, plan scale]
    [0, 0.6, 1],
    [0.6, 0.69, 0.9],
    [0.69, 0.76, 0.79],
    [0.76, 0.81, 0.67],
    [0.81, 0.845, 0.54],
  ];
  for (const [a, b, s] of tiers) {
    const pts = scaleRing(plan, s, cx, 0);
    const bands = Math.max(1, Math.round((b - a) * 40));
    for (let i = 0; i < bands; i++) {
      const y0 = H * (a + ((b - a) * i) / bands);
      const y1 = H * (a + ((b - a) * (i + 1)) / bands);
      band(m, { y: y0, pts }, { y: y1, pts }, i % 2 ? STEEL : STEEL_DARK);
    }
    cap(m, { y: H * b, pts }, true, STEEL);
  }
  // Pinnacle drum, then the spire with its rings.
  lathe(m, [[R * 0.42, H * 0.845], [R * 0.36, H * 0.87], [R * 0.3, H * 0.88], [R * 0.16, H * 0.9]], 16, STEEL, cx, 0);
  lathe(m, [[R * 0.16, H * 0.9], [R * 0.09, H * 0.93], [R * 0.13, H * 0.935], [R * 0.06, H * 0.96], [R * 0.08, H * 0.965], [0.004, H]], 10, STEEL_DARK, cx, 0);
  // The bustle: a smaller round annex on the outer side.
  const bx = cx + bustleSide * R * 1.05;
  lathe(m, [[R * 0.48, 0], [R * 0.48, H * 0.4], [R * 0.36, H * 0.42], [R * 0.2, H * 0.45]], 14, (k) => (k === 0 ? STEEL_DARK : STEEL), bx, 0);
  return m;
}

/** KLCC: the Petronas Twin Towers with the double-decker skybridge, on the Suria KLCC podium. */
export function petronas(H: number = LANDMARK_HEIGHT.klcc): MeshData {
  const R = 0.3;
  const gap = 1.25; // centre to centre
  const left = petronasTower(H, R, -gap / 2, -1);
  const right = petronasTower(H, R, gap / 2, 1);
  const m = emptyMesh();
  // Skybridge at about two-fifths of the height, with its two-legged support.
  const yb = H * 0.38;
  box(m, 0, yb, 0, gap - R * 1.4, 0.09, 0.14, STEEL_DARK);
  box(m, 0, yb + 0.09, 0, gap - R * 1.4, 0.03, 0.12, STEEL);
  const legY = H * 0.28;
  for (const side of [-1, 1]) {
    const x0 = side * (gap / 2 - R * 0.75);
    const xm = side * 0.12;
    // A slanted leg from the tower to the bridge's middle.
    const a: V3 = [x0, legY, 0.04];
    const b: V3 = [xm, yb, 0.04];
    const c: V3 = [xm, yb, -0.04];
    const d: V3 = [x0, legY, -0.04];
    tri(m, a, b, c, STEEL_DARK);
    tri(m, a, c, d, STEEL_DARK);
    tri(m, a, c, b, STEEL_DARK);
    tri(m, a, d, c, STEEL_DARK);
  }
  // Suria KLCC: a low curved podium wrapping the front.
  prism(m, roundedRect(gap + 1.6, 1.2, 0.5, 4, 0, 0.15), 0, 0.28, "#D8D2C6");
  return merge(left, right, m);
}

/** Merdeka 118: a tapering, diamond-faceted tower (the songket pattern) with a tall spire. */
export function merdeka118(H: number = LANDMARK_HEIGHT.merdeka118): MeshData {
  const m = emptyMesh();
  const body = H * 0.765; // the spire is the last quarter
  const n = 8;
  const levels = 14;
  const rings: Ring[] = [];
  for (let i = 0; i <= levels; i++) {
    const t = i / levels;
    // Wide at the base, tapering faster near the top.
    const s = 1 - 0.5 * t - 0.18 * t * t;
    const phase = i % 2 ? Math.PI / n : 0;
    rings.push({ y: body * t, pts: circle(n, 0.36 * s, 0.3 * s, phase) });
  }
  for (let i = 0; i < levels; i++) twistBand(m, rings[i], rings[i + 1], i % 2 ? GLASS : GLASS_DARK, i % 2 ? GLASS_DARK : GLASS);
  cap(m, rings[0], false, GLASS_DARK);
  // The crown narrows into the spire base.
  const top = rings[levels];
  const crown: Ring = { y: body + H * 0.04, pts: scaleRing(top.pts, 0.45) };
  twistBand(m, top, { ...crown, pts: circle(n, 0.36 * 0.32 * 0.45, 0.3 * 0.32 * 0.45, levels % 2 ? 0 : Math.PI / n) }, STEEL, STEEL_DARK);
  // Spire: faceted and slender, to the tip.
  lathe(m, [[0.06, crown.y], [0.045, crown.y + H * 0.08], [0.03, crown.y + H * 0.14], [0.004, H]], 8, STEEL);
  // Podium (Merdeka 118 mall) at the foot.
  prism(m, roundedRect(1.6, 1.1, 0.25, 3, 0, 0.1), 0, 0.3, "#D5D0C4");
  return m;
}

/** TRX Exchange 106: a rounded-square tower, gently tapered, cut by a slanted glass crown. */
export function trx(H: number = LANDMARK_HEIGHT.trx): MeshData {
  const m = emptyMesh();
  const crownStart = H * 0.86;
  const plan = roundedRect(0.68, 0.68, 0.16, 3);
  const bands = 24;
  for (let i = 0; i < bands; i++) {
    const t0 = i / bands;
    const t1 = (i + 1) / bands;
    const a: Ring = { y: crownStart * t0, pts: scaleRing(plan, 1 - 0.14 * t0) };
    const b: Ring = { y: crownStart * t1, pts: scaleRing(plan, 1 - 0.14 * t1) };
    // Vertical fins: alternate the colour around the plan.
    band(m, a, b, (k) => (k % 2 ? GLASS_DARK : "#9FC0DA"));
  }
  cap(m, { y: 0, pts: plan }, false, GLASS);
  // Crown: walls rise to a roof that slopes from front-left (low) to back-right (high).
  const s = 1 - 0.14;
  const ring = scaleRing(plan, s);
  const minX = Math.min(...ring.map((p) => p[0]));
  const maxX = Math.max(...ring.map((p) => p[0]));
  const yTop = (x: number, z: number) => crownStart + (H - crownStart) * (0.25 + 0.75 * (((x - minX) / (maxX - minX)) * 0.6 + ((0.34 - z) / 0.68) * 0.4));
  const n = ring.length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const [x0, z0] = ring[i];
    const [x1, z1] = ring[j];
    const p0: V3 = [x0, crownStart, z0];
    const p1: V3 = [x1, crownStart, z1];
    tri(m, p0, [x0, yTop(x0, z0), z0], [x1, yTop(x1, z1), z1], "#B9D3E6");
    tri(m, p0, [x1, yTop(x1, z1), z1], p1, "#B9D3E6");
  }
  const cx = ring.reduce((t, p) => t + p[0], 0) / n;
  const cz = ring.reduce((t, p) => t + p[1], 0) / n;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    tri(m, [cx, yTop(cx, cz), cz], [ring[j][0], yTop(ring[j][0], ring[j][1]), ring[j][1]], [ring[i][0], yTop(ring[i][0], ring[i][1]), ring[i][1]], "#D9E7F1");
  }
  // A thin mast at the high corner reaches the full height.
  lathe(m, [[0.025, yTop(maxX - 0.1, -0.2) - 0.02], [0.004, H]], 6, STEEL);
  // Podium: TRX mall with a green roof park.
  prism(m, roundedRect(1.9, 1.2, 0.3, 3, 0, 0.1), 0, 0.26, "#D5D0C4");
  prism(m, roundedRect(1.5, 0.9, 0.25, 3, 0, 0.15), 0.26, 0.3, "#8DBF6A");
  return m;
}

/** KL Tower (Menara Kuala Lumpur) without its hill: shaft, onion-shaped pod and antenna mast. */
export function klTower(H: number = LANDMARK_HEIGHT.kltower - KL_TOWER_HILL): MeshData {
  const m = emptyMesh();
  const podY = H * 0.6;
  // Lobby building at the foot.
  lathe(m, [[0.42, 0], [0.42, 0.18], [0.3, 0.26], [0.12, 0.3]], 12, "#E4DFD4");
  // The shaft tapers slightly up to the pod.
  lathe(m, [[0.12, 0.28], [0.1, podY - 0.05], [0.12, podY]], 10, "#EAE6DE");
  // The pod: an onion shape, with a band of blue glass for the restaurant and deck.
  lathe(
    m,
    [
      [0.12, podY],
      [0.26, podY + 0.06],
      [0.34, podY + 0.14],
      [0.35, podY + 0.22],
      [0.33, podY + 0.3],
      [0.26, podY + 0.37],
      [0.16, podY + 0.43],
      [0.1, podY + 0.5],
    ],
    20,
    (k) => (k === 2 || k === 3 ? GLASS_DARK : k === 4 ? GLASS : "#F1EEE8"),
  );
  // Upper ring and antenna.
  lathe(m, [[0.1, podY + 0.5], [0.08, podY + 0.62], [0.11, podY + 0.64], [0.05, podY + 0.7]], 10, "#E4DFD4");
  lathe(m, [[0.035, podY + 0.7], [0.022, H * 0.88], [0.016, H * 0.93], [0.005, H]], 6, (k) => (k === 0 ? "#D9D6CF" : "#C83A32"));
  return m;
}

/** Bukit Nanas and other hills: a soft mound of radius r and height h, two greens. */
export function hill(r: number, h: number): MeshData {
  const m = emptyMesh();
  const steps = 6;
  const profile: [number, number][] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    profile.push([r * Math.cos((t * Math.PI) / 2) ** 0.8 + 1e-3, h * Math.sin((t * Math.PI) / 2)]);
  }
  lathe(m, profile, 18, (k) => (k % 2 ? "#6FA857" : "#7DB663"));
  return m;
}

/**
 * Cartoon girth: each landmark is drawn a little stouter than life so it holds its own next to
 * the board's towers, while the height and every proportion along the height stay true.
 */
export const GIRTH = { klcc: 1.5, merdeka118: 1.7, trx: 1.6, kltower: 1.7 } as const;

export type LandmarkBuilder = () => MeshData;
export const LANDMARKS: Record<keyof typeof GIRTH, LandmarkBuilder> = {
  klcc: () => scaleXZ(petronas(), GIRTH.klcc),
  merdeka118: () => scaleXZ(merdeka118(), GIRTH.merdeka118),
  trx: () => scaleXZ(trx(), GIRTH.trx),
  kltower: () => scaleXZ(klTower(), GIRTH.kltower),
};

// Re-exported for tests.
export { circle };
