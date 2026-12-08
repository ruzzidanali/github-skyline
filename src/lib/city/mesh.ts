/**
 * Tiny mesh toolkit for the code-made landmarks and buildings. Pure data (no three.js), so
 * the shapes can be unit-tested and previewed offline. Flat-shaded triangles with a colour
 * per vertex; y is up, the front faces +z.
 */
export type MeshData = { positions: number[]; normals: number[]; colors: number[] };

export type V3 = [number, number, number];
/** A horizontal ring of points at height y: [x, z] pairs, turning from +x toward +z (like `circle`), so walls face outward. */
export type Ring = { y: number; pts: [number, number][] };

export const emptyMesh = (): MeshData => ({ positions: [], normals: [], colors: [] });

export function hex(c: string): V3 {
  const n = parseInt(c.replace("#", ""), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

export function tri(m: MeshData, a: V3, b: V3, c: V3, color: string | V3) {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
  const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  const len = Math.hypot(nx, ny, nz);
  if (len < 1e-12) return; // degenerate
  nx /= len; ny /= len; nz /= len;
  const col = typeof color === "string" ? hex(color) : color;
  for (const p of [a, b, c]) {
    m.positions.push(p[0], p[1], p[2]);
    m.normals.push(nx, ny, nz);
    m.colors.push(col[0], col[1], col[2]);
  }
}

export function quad(m: MeshData, a: V3, b: V3, c: V3, d: V3, color: string | V3) {
  tri(m, a, b, c, color);
  tri(m, a, c, d, color);
}

/** Points of a regular polygon (or ellipse) around (cx, cz). */
export function circle(n: number, rx: number, rz = rx, phase = 0, cx = 0, cz = 0): [number, number][] {
  return Array.from({ length: n }, (_, i) => {
    const a = phase + (i / n) * Math.PI * 2;
    return [cx + Math.cos(a) * rx, cz + Math.sin(a) * rz];
  });
}

/** Rectangle with rounded corners, `seg` points per corner. */
export function roundedRect(w: number, d: number, r: number, seg = 3, cx = 0, cz = 0): [number, number][] {
  const out: [number, number][] = [];
  const corners: [number, number, number][] = [
    [w / 2 - r, d / 2 - r, 0],
    [-w / 2 + r, d / 2 - r, Math.PI / 2],
    [-w / 2 + r, -d / 2 + r, Math.PI],
    [w / 2 - r, -d / 2 + r, (3 * Math.PI) / 2],
  ];
  for (const [x, z, a0] of corners) {
    for (let i = 0; i <= seg; i++) {
      const a = a0 + (i / seg) * (Math.PI / 2);
      out.push([cx + x + Math.cos(a) * r, cz + z + Math.sin(a) * r]);
    }
  }
  return out;
}

export const scaleRing = (pts: [number, number][], s: number, cx = 0, cz = 0): [number, number][] =>
  pts.map(([x, z]) => [cx + (x - cx) * s, cz + (z - cz) * s]);

/** Side walls between two rings with the same number of points. */
export function band(m: MeshData, a: Ring, b: Ring, color: string | V3 | ((i: number) => string | V3)) {
  const n = a.pts.length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const col = typeof color === "function" ? color(i) : color;
    quad(m, [a.pts[i][0], a.y, a.pts[i][1]], [b.pts[i][0], b.y, b.pts[i][1]], [b.pts[j][0], b.y, b.pts[j][1]], [a.pts[j][0], a.y, a.pts[j][1]], col);
  }
}

/**
 * Side walls between two rings whose points are offset by half a step (an antiprism band):
 * each wall becomes two triangles, which reads as a diamond-cut facade.
 */
export function twistBand(m: MeshData, a: Ring, b: Ring, color: string | V3, color2: string | V3 = color) {
  const n = a.pts.length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const A0: V3 = [a.pts[i][0], a.y, a.pts[i][1]];
    const A1: V3 = [a.pts[j][0], a.y, a.pts[j][1]];
    const B0: V3 = [b.pts[i][0], b.y, b.pts[i][1]];
    const B1: V3 = [b.pts[j][0], b.y, b.pts[j][1]];
    tri(m, A0, B0, A1, color);
    tri(m, A1, B0, B1, color2);
  }
}

/** A flat cap over a ring (fan from its centroid), facing up or down. */
export function cap(m: MeshData, r: Ring, up: boolean, color: string | V3) {
  const cx = r.pts.reduce((s, p) => s + p[0], 0) / r.pts.length;
  const cz = r.pts.reduce((s, p) => s + p[1], 0) / r.pts.length;
  const c: V3 = [cx, r.y, cz];
  const n = r.pts.length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const p: V3 = [r.pts[i][0], r.y, r.pts[i][1]];
    const q: V3 = [r.pts[j][0], r.y, r.pts[j][1]];
    if (up) tri(m, c, q, p, color);
    else tri(m, c, p, q, color);
  }
}

/** Straight prism: polygon extruded from y0 to y1, optionally tapered to `top` scale. */
export function prism(m: MeshData, pts: [number, number][], y0: number, y1: number, color: string | V3, top = 1, cx = 0, cz = 0) {
  const a: Ring = { y: y0, pts };
  const b: Ring = { y: y1, pts: scaleRing(pts, top, cx, cz) };
  band(m, a, b, color);
  cap(m, b, true, color);
  cap(m, a, false, color);
}

export function box(m: MeshData, x: number, y: number, z: number, w: number, h: number, d: number, color: string | V3) {
  prism(m, [[x + w / 2, z + d / 2], [x + w / 2, z - d / 2], [x - w / 2, z - d / 2], [x - w / 2, z + d / 2]].reverse() as [number, number][], y, y + h, color);
}

/** Surface of revolution: profile of [radius, y] from bottom to top, around (cx, cz). */
export function lathe(m: MeshData, profile: [number, number][], n: number, color: string | V3 | ((k: number) => string | V3), cx = 0, cz = 0) {
  for (let k = 0; k + 1 < profile.length; k++) {
    const [r0, y0] = profile[k];
    const [r1, y1] = profile[k + 1];
    const col = typeof color === "function" ? color(k) : color;
    band(m, { y: y0, pts: circle(n, Math.max(r0, 1e-4), Math.max(r0, 1e-4), 0, cx, cz) }, { y: y1, pts: circle(n, Math.max(r1, 1e-4), Math.max(r1, 1e-4), 0, cx, cz) }, col);
  }
}

/** Move a mesh, optionally turning it about y first. */
export function transform(src: MeshData, dx: number, dy: number, dz: number, rotY = 0): MeshData {
  const c = Math.cos(rotY);
  const s = Math.sin(rotY);
  const out: MeshData = { positions: [], normals: [], colors: [...src.colors] };
  for (let i = 0; i < src.positions.length; i += 3) {
    const x = src.positions[i], y = src.positions[i + 1], z = src.positions[i + 2];
    out.positions.push(x * c + z * s + dx, y + dy, -x * s + z * c + dz);
    const nx = src.normals[i], ny = src.normals[i + 1], nz = src.normals[i + 2];
    out.normals.push(nx * c + nz * s, ny, -nx * s + nz * c);
  }
  return out;
}

export function merge(...meshes: MeshData[]): MeshData {
  const out = emptyMesh();
  for (const m of meshes) append(out, m);
  return out;
}

export function bounds(m: MeshData) {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < m.positions.length; i += 3) {
    for (let k = 0; k < 3; k++) {
      min[k] = Math.min(min[k], m.positions[i + k]);
      max[k] = Math.max(max[k], m.positions[i + k]);
    }
  }
  return { min, max };
}

/** Widen (or narrow) a mesh in x and z about its own axis, keeping its height. */
export function scaleXZ(src: MeshData, k: number): MeshData {
  const out: MeshData = { positions: [], normals: [], colors: [...src.colors] };
  for (let i = 0; i < src.positions.length; i += 3) {
    out.positions.push(src.positions[i] * k, src.positions[i + 1], src.positions[i + 2] * k);
    // Normals of a mesh stretched by (k, 1, k) scale by (1/k, 1, 1/k), then renormalise.
    const nx = src.normals[i] / k, ny = src.normals[i + 1], nz = src.normals[i + 2] / k;
    const len = Math.hypot(nx, ny, nz) || 1;
    out.normals.push(nx / len, ny / len, nz / len);
  }
  return out;
}

/** Turn a mesh about the x axis by +90°: its y axis becomes +z (for lathed parts lying flat). */
export function yToZ(src: MeshData): MeshData {
  const out: MeshData = { positions: [], normals: [], colors: [...src.colors] };
  for (let i = 0; i < src.positions.length; i += 3) {
    out.positions.push(src.positions[i], -src.positions[i + 2], src.positions[i + 1]);
    out.normals.push(src.normals[i], -src.normals[i + 2], src.normals[i + 1]);
  }
  return out;
}

/** Stretch a mesh by (kx, 1, kz) about its own axis. */
export function stretchXZ(src: MeshData, kx: number, kz: number): MeshData {
  const out: MeshData = { positions: [], normals: [], colors: [...src.colors] };
  for (let i = 0; i < src.positions.length; i += 3) {
    out.positions.push(src.positions[i] * kx, src.positions[i + 1], src.positions[i + 2] * kz);
    const nx = src.normals[i] / kx, ny = src.normals[i + 1], nz = src.normals[i + 2] / kz;
    const len = Math.hypot(nx, ny, nz) || 1;
    out.normals.push(nx / len, ny / len, nz / len);
  }
  return out;
}

/** A thin flat plate from any simple polygon given as [x, z] points in either order. */
export function plate(m: MeshData, pts: [number, number][], y0: number, y1: number, color: string | V3) {
  const cx = pts.reduce((t, p) => t + p[0], 0) / pts.length;
  const cz = pts.reduce((t, p) => t + p[1], 0) / pts.length;
  const sorted = [...pts].sort((a, b) => Math.atan2(a[1] - cz, a[0] - cx) - Math.atan2(b[1] - cz, b[0] - cx));
  prism(m, sorted, y0, y1, color);
}

/** A two-sided vertical panel from a polygon given as [z, y] points, centred on x = x0, thickness t. */
export function fin(m: MeshData, pts: [number, number][], x0: number, t: number, color: string | V3) {
  const n = pts.length;
  for (const side of [-1, 1]) {
    const x = x0 + (side * t) / 2;
    for (let i = 1; i + 1 < n; i++) {
      const a: V3 = [x, pts[0][1], pts[0][0]];
      const b: V3 = [x, pts[i][1], pts[i][0]];
      const c: V3 = [x, pts[i + 1][1], pts[i + 1][0]];
      if (side > 0) tri(m, a, b, c, color);
      else tri(m, a, c, b, color);
    }
  }
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const q = pts[(i + 1) % n];
    quad(m, [x0 - t / 2, p[1], p[0]], [x0 + t / 2, p[1], p[0]], [x0 + t / 2, q[1], q[0]], [x0 - t / 2, q[1], q[0]], color);
  }
}

/** Add `src`'s triangles to `dst` in place. */
export function append(dst: MeshData, src: MeshData) {
  for (const k of ["positions", "normals", "colors"] as const) for (const v of src[k]) dst[k].push(v);
}
