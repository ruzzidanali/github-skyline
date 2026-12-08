import { append, box, emptyMesh, lathe, prism, roundedRect, transform, type MeshData } from "./mesh";

/** Code-made trains, stations and scooters. Everything faces +z and sits on y = 0. */

const GLASS = "#5D84A8";

/** One train car: white body, glass band, coloured stripe, grey roof, dark bogies. `nose` rounds the front. */
export function trainCar(length: number, stripe: string, nose = false): MeshData {
  const m = emptyMesh();
  const w = 0.6;
  const body = length - (nose ? 0.25 : 0);
  const z0 = nose ? -0.125 : 0;
  // Bogies.
  for (const s of [-1, 1]) box(m, 0, 0, z0 + s * body * 0.32, 0.46, 0.1, 0.4, "#2B3036");
  prism(m, roundedRect(w, body, 0.08, 2, 0, z0), 0.1, 0.62, "#F5F6F8");
  // Windows and the livery stripe along both sides.
  for (const s of [-1, 1]) {
    box(m, s * (w / 2 + 0.005), 0.34, z0, 0.012, 0.18, body - 0.3, GLASS);
    box(m, s * (w / 2 + 0.006), 0.22, z0, 0.012, 0.06, body - 0.1, stripe);
  }
  box(m, 0, 0.62, z0, w - 0.1, 0.05, body - 0.2, "#B9C0C8");
  if (nose) {
    // A sloped cab front: the windscreen leans back toward the roof.
    const zf = z0 + body / 2;
    prism(m, roundedRect(w, 0.25, 0.1, 2, 0, zf + 0.125), 0.1, 0.42, "#F5F6F8");
    box(m, 0, 0.42, zf + 0.06, w - 0.12, 0.18, 0.13, GLASS);
    box(m, 0, 0.16, zf + 0.244, w - 0.2, 0.05, 0.01, stripe);
  }
  return m;
}

/** A station over the viaduct: platforms either side under an arched slatted roof. */
export function station(length = 5): MeshData {
  const m = emptyMesh();
  for (const s of [-1, 1]) {
    box(m, s * 0.95, 0, 0, 0.5, 0.06, length, "#D8D2C6");
    box(m, s * 1.18, 0.06, 0, 0.04, 0.35, length, "#9EA8B4");
    for (const z of [-length / 2 + 0.4, 0, length / 2 - 0.4]) box(m, s * 1.15, 0.06, z, 0.06, 0.95, 0.06, "#9EA8B4");
  }
  // Arched roof along the platforms, in slats.
  const slats = 7;
  for (let i = 0; i < slats; i++) {
    const a0 = -Math.PI / 2 + (i / slats) * Math.PI;
    const a1 = -Math.PI / 2 + ((i + 1) / slats) * Math.PI;
    const x0 = Math.sin(a0) * 1.35;
    const x1 = Math.sin(a1) * 1.35;
    const y0 = 1.0 + Math.cos(a0) * 0.3;
    const y1 = 1.0 + Math.cos(a1) * 0.3;
    const cx = (x0 + x1) / 2;
    box(m, cx, Math.min(y0, y1), 0, Math.abs(x1 - x0) + 0.02, Math.abs(y1 - y0) + 0.04, length + 0.3, i % 2 ? "#ECE6D8" : "#E2DACA");
  }
  return m;
}

/** The stair tower from the platform down to the pavement (stands on the ground, `height` tall). */
export function stairTower(height: number): MeshData {
  const m = emptyMesh();
  box(m, 0, 0, 0, 0.5, height + 0.3, 0.9, "#E8E4DC");
  box(m, 0.255, 0.2, 0, 0.01, height - 0.1, 0.6, GLASS);
  box(m, 0, height + 0.3, 0, 0.6, 0.05, 1.0, "#9EA8B4");
  return m;
}

/** A small scooter ("kapcai") with its rider. White parts take the per-bike tint. */
export function motorcycle(): MeshData {
  const m = emptyMesh();
  // Wheels: short cylinders lying across.
  for (const z of [-0.16, 0.17]) {
    const wheel = emptyMesh();
    lathe(wheel, [[0.075, -0.03], [0.075, 0.03]], 10, "#22252A");
    // Lathe makes a ring around y; turn it so the axle runs along x.
    for (let i = 0; i < wheel.positions.length; i += 3) {
      const x = wheel.positions[i], y = wheel.positions[i + 1];
      wheel.positions[i] = y;
      wheel.positions[i + 1] = x;
      const nx = wheel.normals[i], ny = wheel.normals[i + 1];
      wheel.normals[i] = ny;
      wheel.normals[i + 1] = nx;
    }
    append(m, transform(wheel, 0, 0.075, z));
  }
  // Body, footboard, front shield and handlebar.
  box(m, 0, 0.09, -0.08, 0.13, 0.12, 0.26, "#FFFFFF");
  box(m, 0, 0.07, 0.06, 0.11, 0.03, 0.16, "#3E4349");
  box(m, 0, 0.1, 0.16, 0.11, 0.2, 0.05, "#FFFFFF");
  box(m, 0, 0.3, 0.16, 0.26, 0.02, 0.02, "#22252A");
  box(m, 0, 0.21, -0.1, 0.12, 0.03, 0.2, "#2B3036"); // seat
  // Rider: legs, body, arms and helmet.
  box(m, 0, 0.24, -0.06, 0.15, 0.06, 0.12, "#3E4A5C");
  box(m, 0, 0.27, -0.09, 0.16, 0.2, 0.09, "#FFFFFF");
  box(m, 0, 0.42, 0.0, 0.2, 0.04, 0.14, "#FFFFFF");
  lathe(m, [[0.06, 0.47], [0.075, 0.51], [0.065, 0.57], [0.02, 0.6]], 8, "#FFFFFF", 0, -0.08);
  box(m, 0, 0.5, -0.02, 0.08, 0.03, 0.02, "#22252A"); // visor
  return m;
}

/** A city bus (generic livery): white with a red band, long windows, roof air-con. About 2.3 long. */
export function bus(): MeshData {
  const m = emptyMesh();
  const L = 2.3;
  const w = 0.6;
  for (const z of [-0.75, 0.72]) for (const s of [-1, 1]) box(m, s * 0.26, 0, z, 0.1, 0.16, 0.18, "#22252A");
  prism(m, roundedRect(w, L, 0.08, 2), 0.06, 0.7, "#F5F6F8");
  for (const s of [-1, 1]) {
    box(m, s * (w / 2 + 0.005), 0.38, -0.05, 0.012, 0.22, L - 0.6, GLASS);
    box(m, s * (w / 2 + 0.006), 0.2, 0, 0.012, 0.1, L - 0.1, "#D93A34");
  }
  // Windscreen, destination sign and rear window.
  box(m, 0, 0.3, L / 2 + 0.003, w - 0.1, 0.3, 0.012, GLASS);
  box(m, 0, 0.62, L / 2 + 0.004, w - 0.2, 0.06, 0.012, "#F3A33B");
  box(m, 0, 0.4, -L / 2 - 0.003, w - 0.16, 0.18, 0.012, GLASS);
  box(m, 0, 0.7, -0.2, w - 0.2, 0.08, 0.7, "#D9DDE2");
  return m;
}
