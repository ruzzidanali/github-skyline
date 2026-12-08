import { append, box, emptyMesh, fin, lathe, merge, plate, prism, roundedRect, quad, transform, yToZ, type MeshData, type V3 } from "./mesh";

/**
 * KLIA pieces, modelled in code. Generic livery: no airline branding.
 * Every piece stands at 3 or under.
 */

const WHITE = "#F5F6F8";
const GLASS = "#7FA6C9";
const ROOF = "#ECE6D8";

/** A twin-engine airliner, nose toward +z, wheels on y = 0. About 2.4 long, 2.3 across. */
export function airliner(): MeshData {
  const body = emptyMesh();
  // Fuselage, lathed along y and laid along z: tail at z 0, nose at z 2.4.
  lathe(
    body,
    [[0.02, 0], [0.11, 0.12], [0.16, 0.45], [0.17, 1.6], [0.155, 2.02], [0.1, 2.28], [0.03, 2.4]],
    10,
    (k) => (k === 4 ? "#DDE3EA" : WHITE),
  );
  const fuselage = transform(yToZ(body), 0, 0.26, -1.2);
  const m = emptyMesh();
  // Cheatline along both sides.
  for (const side of [-1, 1]) box(m, side * 0.165, 0.27, 0.1, 0.012, 0.05, 1.9, "#1F4E9C");
  // Cockpit windows.
  box(m, 0, 0.33, 0.95, 0.18, 0.05, 0.12, "#2B3A4A");
  // Swept wings and tailplane.
  for (const side of [-1, 1]) {
    plate(m, [[side * 0.12, 0.3], [side * 1.15, -0.2], [side * 1.15, -0.36], [side * 0.12, -0.15]], 0.18, 0.22, "#E7EAEE");
    plate(m, [[side * 0.06, -0.92], [side * 0.45, -1.12], [side * 0.45, -1.2], [side * 0.06, -1.08]], 0.34, 0.36, "#E7EAEE");
    // Engine under each wing.
    const eng = emptyMesh();
    lathe(eng, [[0.07, 0], [0.085, 0.05], [0.08, 0.32], [0.06, 0.36]], 10, "#9EA8B4");
    append(m, transform(yToZ(eng), side * 0.5, 0.11, -0.12));
    // Pylon.
    box(m, side * 0.5, 0.16, 0.0, 0.03, 0.04, 0.2, "#C9CFD7");
  }
  // Tail fin, blue with a red band.
  fin(m, [[-1.18, 0.38], [-0.78, 0.38], [-1.05, 0.95], [-1.22, 0.95]], 0, 0.03, "#1F4E9C");
  fin(m, [[-1.1, 0.62], [-0.97, 0.62], [-1.0, 0.7], [-1.12, 0.7]], 0, 0.034, "#D93A34");
  // Landing gear.
  for (const [x, z] of [[0, 0.85], [-0.18, -0.1], [0.18, -0.1]] as const) box(m, x, 0, z, 0.05, 0.1, 0.05, "#3E4349");
  return merge(fuselage, m);
}

/**
 * The main terminal: glass walls under KLIA's "forest" roof, a grid of hyperbolic-paraboloid
 * shell modules (each a saddle, flipped against its neighbours so the edges meet).
 */
export function kliaTerminal(w: number, d: number): MeshData {
  const m = emptyMesh();
  const h0 = 0.95;
  const dh = 0.15;
  // Glass walls and a solid back.
  box(m, 0, 0, 0, w - 0.6, h0 - 0.2, d - 0.6, GLASS);
  box(m, 0, 0, -d / 2 + 0.6, w - 0.6, h0 - 0.2, 0.3, "#D8D2C6");
  const cols = Math.max(2, Math.round(w / 2.2));
  const rows = Math.max(2, Math.round(d / 2.2));
  const mw = w / cols;
  const md = d / rows;
  const sub = 4;
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      const sign = (i + j) % 2 ? -1 : 1;
      const x0 = -w / 2 + i * mw;
      const z0 = -d / 2 + j * md;
      const at = (a: number, b: number): V3 => {
        const u = (a / sub) * 2 - 1;
        const v = (b / sub) * 2 - 1;
        return [x0 + (a / sub) * mw, h0 + dh * sign * u * v, z0 + (b / sub) * md];
      };
      for (let a = 0; a < sub; a++) {
        for (let b = 0; b < sub; b++) {
          // Top surface (facing up), and the underside for the view through the glass.
          quad(m, at(a, b), at(a, b + 1), at(a + 1, b + 1), at(a + 1, b), ROOF);
          quad(m, at(a, b), at(a + 1, b), at(a + 1, b + 1), at(a, b + 1), "#CFC6B4");
        }
      }
      // The column under each module's centre.
      lathe(m, [[0.08, 0], [0.05, h0 - 0.05], [0.12, h0]], 6, "#B9B1A2", x0 + mw / 2, z0 + md / 2);
    }
  }
  // Kerbside canopy on the city side (+z).
  box(m, 0, 0.55, d / 2 + 0.5, w * 0.8, 0.06, 1.0, ROOF);
  return m;
}

/** The X-shaped satellite terminal with the rainforest courtyard at its heart. */
export function satelliteTerminal(): MeshData {
  const m = emptyMesh();
  const spine = emptyMesh();
  box(spine, 0, 0, 0, 26, 0.7, 1.8, WHITE);
  box(spine, 0, 0.12, 0.91, 25, 0.4, 0.02, GLASS);
  box(spine, 0, 0.12, -0.91, 25, 0.4, 0.02, GLASS);
  box(spine, 0, 0.7, 0, 26.2, 0.06, 2.0, ROOF);
  const arm = emptyMesh();
  box(arm, 0, 0, 0, 14, 0.6, 1.4, WHITE);
  box(arm, 0, 0.6, 0, 14.2, 0.06, 1.6, ROOF);
  // Rainforest in a round glass court.
  lathe(m, [[2.1, 0], [2.1, 0.75], [1.7, 1.05], [0.9, 1.25], [0.05, 1.32]], 18, (k) => (k === 0 ? GLASS : "#A9CBE3"));
  for (const [x, z, r] of [[0.6, 0.3, 0.5], [-0.7, 0.4, 0.45], [0.1, -0.8, 0.55], [-0.4, -0.2, 0.4]] as const) {
    lathe(m, [[r, 0.1], [r * 0.8, 0.5], [0.02, 0.9]], 7, "#4C8A49", x, z);
  }
  return merge(spine, transform(arm, 0, 0, 0, 0.5), transform(arm, 0, 0, 0, -0.5), m);
}

/** KLIA's control tower: a slim shaft with the torch-shaped cab. */
export function controlTower(): MeshData {
  const m = emptyMesh();
  prism(m, roundedRect(1.6, 1.2, 0.3, 3), 0, 0.5, "#D8D2C6");
  lathe(m, [[0.22, 0.5], [0.16, 2.15]], 10, "#E8E4DC");
  // The torch: flaring out to the glass cab, a roof, and the mast.
  lathe(m, [[0.16, 2.15], [0.42, 2.45]], 14, "#E8E4DC");
  lathe(m, [[0.42, 2.45], [0.44, 2.68]], 14, "#4F7FA8");
  lathe(m, [[0.46, 2.68], [0.3, 2.78], [0.05, 2.82]], 14, "#C9CFD7");
  lathe(m, [[0.02, 2.82], [0.006, 3]], 4, "#D93A34");
  return m;
}
