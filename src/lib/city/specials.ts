import { box, circle, emptyMesh, lathe, prism, roundedRect, scaleRing, type MeshData } from "./mesh";

/**
 * Code-made special buildings. Each fills a lot of w × d centred on the origin, front facing +z,
 * and stays at 3 or under (they stand next to the ring road).
 */

const WALL = "#F1E9D8";
const WHITE = "#F6F4EF";
const GLASS = "#6F9CC4";
const ROOF = "#4F6D8A";

/** Rows of windows across a wall facing +z (or -z with `dir` -1), one strip per floor. */
function windowStrips(m: MeshData, x: number, z: number, w: number, floors: number, floorH: number, y0 = 0, dir = 1, color = GLASS) {
  for (let f = 0; f < floors; f++) {
    box(m, x, y0 + f * floorH + floorH * 0.35, z + dir * 0.012, w - 0.2, floorH * 0.38, 0.03, color);
  }
}

/** Malaysian flag on a pole (simplified: red/white stripes, blue canton). */
function flag(m: MeshData, x: number, z: number, h: number) {
  box(m, x, 0, z, 0.03, h, 0.03, "#D9D6CF");
  const fw = 0.38;
  const fh = 0.2;
  for (let i = 0; i < 4; i++) box(m, x + fw / 2 + 0.015, h - fh + (i * fh) / 4, z, fw, fh / 4, 0.01, i % 2 ? "#FFFFFF" : "#CC0001");
  box(m, x + 0.015 + fw / 4, h - fh / 2, z + 0.006, fw / 2, fh / 2, 0.012, "#010066");
  box(m, x + 0.015 + fw / 4, h - fh / 4 - 0.025, z + 0.013, 0.05, 0.05, 0.005, "#FFCC00");
}

export function school(w: number, d: number): MeshData {
  const m = emptyMesh();
  const H = 1.4;
  const floors = 3;
  const backZ = -d / 2 + 0.8;
  const bw = w * 0.82;
  // U-shaped block: a long back wing and two side wings around the assembly yard.
  box(m, 0, 0, backZ, bw, H, 1.2, WALL);
  box(m, 0, H, backZ, bw + 0.1, 0.08, 1.3, ROOF);
  windowStrips(m, 0, backZ + 0.6, bw, floors, H / floors);
  for (const side of [-1, 1]) {
    const wx = side * (bw / 2 - 0.6);
    box(m, wx, 0, backZ + 1.7, 1.2, H, 2.2, WALL);
    box(m, wx, H, backZ + 1.7, 1.3, 0.08, 2.3, ROOF);
    windowStrips(m, wx, backZ + 2.8, 1.2, floors, H / floors);
  }
  // Field with a running track in front.
  const fz = d / 4 + 0.3;
  const fw = w * 0.8;
  const fd = d / 2 - 0.6;
  prism(m, roundedRect(fw, fd, fd / 2 - 0.01, 6, 0, fz), 0, 0.02, "#B5523B");
  prism(m, roundedRect(fw - 0.6, fd - 0.6, fd / 2 - 0.31, 6, 0, fz), 0.02, 0.03, "#79B45A");
  box(m, 0, 0.03, fz, 0.04, 0.004, fd - 0.7, "#FFFFFF");
  flag(m, -bw / 2 + 0.4, backZ + 3.3, 1.6);
  return m;
}

export function mall(w: number, d: number): MeshData {
  const m = emptyMesh();
  const mw = w * 0.88;
  const md = d * 0.55;
  const z = -d / 2 + md / 2 + 0.2;
  const H = 1.4;
  prism(m, roundedRect(mw, md, 0.6, 4, 0, z), 0, H, "#ECE7DD");
  // Shopfront glass, a coloured signage band and a roof edge.
  box(m, 0, 0.1, z + md / 2 - 0.02, mw - 1.4, 0.75, 0.06, GLASS);
  box(m, 0, 0.95, z + md / 2 - 0.01, mw - 1.4, 0.22, 0.06, "#E4513F");
  prism(m, roundedRect(mw + 0.1, md + 0.1, 0.62, 4, 0, z), H, H + 0.08, "#CFC8BB");
  // Glass atrium dome and two skylight strips.
  lathe(m, [[1.05, H + 0.08], [1.0, H + 0.35], [0.85, H + 0.62], [0.55, H + 0.85], [0.2, H + 0.97], [0.01, H + 1.0]], 16, (k) => (k % 2 ? "#9FC3E0" : GLASS), 0, z);
  for (const side of [-1, 1]) box(m, side * (mw / 4 + 0.4), H + 0.08, z, mw / 4, 0.18, 0.5, "#9FC3E0");
  // Entrance canopy.
  box(m, 0, 0.9, z + md / 2 + 0.35, 2.2, 0.08, 0.8, "#E4513F");
  for (const side of [-1, 1]) box(m, side * 1.0, 0, z + md / 2 + 0.68, 0.06, 0.9, 0.06, "#9EA8B4");
  // Car park in front, with bay lines.
  const pz = d / 2 - (d - md) / 2 + 0.25;
  box(m, 0, 0, pz, mw, 0.015, d - md - 1.1, "#8E9298");
  for (let x = -mw / 2 + 0.6; x <= mw / 2 - 0.6; x += 0.6) box(m, x, 0.015, pz, 0.03, 0.004, d - md - 1.6, "#F4F1E8");
  return m;
}

export function mosque(w: number, d: number): MeshData {
  const m = emptyMesh();
  // Courtyard.
  box(m, 0, 0, 0, w * 0.9, 0.06, d * 0.9, "#E9E2D2");
  const hw = Math.min(4.2, w * 0.55);
  const hd = Math.min(3.6, d * 0.45);
  const hz = -d / 2 + hd / 2 + 0.8;
  const H = 1.0;
  box(m, 0, 0.06, hz, hw, H, hd, WHITE);
  // Arched windows along the front (dark slots).
  for (let i = 0; i < 6; i++) box(m, -hw / 2 + (hw / 6) * (i + 0.5), 0.3, hz + hd / 2 + 0.01, 0.22, 0.5, 0.03, "#3E6A7F");
  box(m, 0, H + 0.06, hz, hw + 0.1, 0.08, hd + 0.1, "#D9B44A");
  // Main onion dome on a drum, with a gold finial.
  const top = H + 0.14;
  lathe(m, [[0.95, top], [0.95, top + 0.25], [1.12, top + 0.55], [1.05, top + 0.85], [0.7, top + 1.15], [0.25, top + 1.35], [0.02, top + 1.45]], 18, "#2D6FA3", 0, hz);
  lathe(m, [[0.05, top + 1.45], [0.03, top + 1.6], [0.06, top + 1.63], [0.005, top + 1.75]], 6, "#D9B44A", 0, hz);
  // Four small domes at the corners.
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const cx = sx * (hw / 2 - 0.4);
      const cz = hz + sz * (hd / 2 - 0.4);
      lathe(m, [[0.3, top], [0.3, top + 0.12], [0.24, top + 0.3], [0.1, top + 0.42], [0.01, top + 0.46]], 10, "#2D6FA3", cx, cz);
    }
  }
  // Two minarets at the front of the courtyard.
  for (const sx of [-1, 1]) {
    const cx = sx * (w * 0.38);
    const cz = d / 2 - 1.0;
    const ring = circle(8, 0.18, 0.18, Math.PI / 8, cx, cz);
    prism(m, ring, 0, 2.2, WHITE, 0.85, cx, cz);
    prism(m, scaleRing(ring, 1.4, cx, cz), 1.7, 1.78, "#D9B44A");
    prism(m, scaleRing(ring, 0.8, cx, cz), 2.2, 2.55, WHITE);
    lathe(m, [[0.17, 2.55], [0.17, 2.6], [0.1, 2.75], [0.01, 2.85]], 8, "#2D6FA3", cx, cz);
    lathe(m, [[0.02, 2.85], [0.003, 2.97]], 4, "#D9B44A", cx, cz);
  }
  return m;
}

export function hospital(w: number, d: number): MeshData {
  const m = emptyMesh();
  const mz = -d / 2 + 1.6;
  const mw = w * 0.5;
  const H = 2.4;
  // Main ward tower and a long low wing.
  box(m, 0, 0, mz, mw, H, 2.4, WHITE);
  windowStrips(m, 0, mz + 1.2, mw, 6, H / 6, 0, 1, "#5FA8A0");
  box(m, 0, H, mz, mw + 0.08, 0.06, 2.48, "#C9CFD7");
  const wz = mz + 2.0;
  box(m, 0, 0, wz, w * 0.86, 1.1, 1.8, "#EDEBE6");
  windowStrips(m, 0, wz + 0.9, w * 0.86, 2, 0.5, 0, 1, "#5FA8A0");
  // Red cross on the tower's front, high up.
  box(m, 0, H - 0.75, mz + 1.22, 0.16, 0.5, 0.03, "#D93A34");
  box(m, 0, H - 0.58, mz + 1.22, 0.5, 0.16, 0.03, "#D93A34");
  // Helipad on the roof.
  const pad = circle(16, 0.7, 0.7, 0, 0, mz);
  prism(m, pad, H + 0.06, H + 0.08, "#3E4349");
  box(m, -0.18, H + 0.08, mz, 0.06, 0.005, 0.5, "#FFFFFF");
  box(m, 0.18, H + 0.08, mz, 0.06, 0.005, 0.5, "#FFFFFF");
  box(m, 0, H + 0.08, mz, 0.36, 0.005, 0.06, "#FFFFFF");
  // Entrance canopy with the drop-off.
  box(m, 0, 0.7, wz + 1.3, 2.4, 0.07, 0.9, "#D93A34");
  for (const side of [-1, 1]) box(m, side * 1.1, 0, wz + 1.65, 0.06, 0.7, 0.06, "#9EA8B4");
  box(m, 0, 0, d / 2 - 1.0, w * 0.7, 0.015, 1.4, "#8E9298");
  return m;
}

export const SPECIALS = { school, mall, mosque, hospital } as const;
