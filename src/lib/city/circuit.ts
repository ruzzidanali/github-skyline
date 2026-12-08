import { box, emptyMesh, lathe, stretchXZ, append, transform, type MeshData } from "./mesh";

/**
 * Sepang pieces, modelled in code. The grandstand sits between the main and back straights and
 * faces both, under its row of leaf-shaped canopies. Everything stands at 3 or under.
 */

/** Double-sided grandstand of length w (along x) and depth d, seats stepping up to the spine. */
export function grandstand(w: number, d = 3.2): MeshData {
  const m = emptyMesh();
  const steps = 5;
  for (const side of [-1, 1]) {
    for (let i = 0; i < steps; i++) {
      // Rows of seats in alternating colours, stepping up toward the middle.
      const row = (d / 2 - 0.15) / steps;
      const z = side * (d / 2 - row / 2 - i * row);
      box(m, 0, 0, z, w, 0.18 + i * 0.16, row, i % 2 ? "#2F6FB3" : "#F3C443");
    }
  }
  box(m, 0, 0, 0, w, 1.05, 0.3, "#D8D2C6");
  // Leaf canopies on masts: a shallow umbrella stretched into a leaf, one per bay.
  const bays = Math.max(3, Math.round(w / 2.4));
  for (let i = 0; i < bays; i++) {
    const x = -w / 2 + (w / bays) * (i + 0.5);
    box(m, x, 1.05, 0, 0.07, 0.5, 0.07, "#9EA8B4");
    const leaf = emptyMesh();
    lathe(leaf, [[0.02, 1.5], [0.5, 1.6], [0.95, 1.52], [1.0, 1.48]], 12, i % 2 ? "#F4F1E8" : "#E9E4D8");
    lathe(leaf, [[1.0, 1.48], [0.5, 1.56], [0.02, 1.46]], 12, "#D5CFC2");
    append(m, transform(stretchXZ(leaf, (w / bays) * 0.42, (d / 2) * 0.85), x, 0, 0));
  }
  return m;
}

/** The pit building along the main straight: garages facing the track (+z), offices above. */
export function pitBuilding(w: number): MeshData {
  const m = emptyMesh();
  box(m, 0, 0, 0, w, 0.85, 1.6, "#ECE7DD");
  const garages = Math.round(w / 0.9);
  for (let i = 0; i < garages; i++) box(m, -w / 2 + (w / garages) * (i + 0.5), 0.02, 0.81, (w / garages) * 0.8, 0.32, 0.02, "#3E4349");
  box(m, 0, 0.45, 0.81, w - 0.2, 0.25, 0.02, "#7FA6C9");
  box(m, 0, 0.85, 0.2, w + 0.3, 0.06, 2.3, "#E8E4DC");
  box(m, 0, 0.8, 1.33, w + 0.3, 0.06, 0.04, "#D93A34");
  // Race control tower at one end.
  box(m, -w / 2 + 1, 0.85, -0.2, 1.4, 0.9, 1.0, "#ECE7DD");
  box(m, -w / 2 + 1, 1.35, 0.31, 1.3, 0.3, 0.02, "#7FA6C9");
  return m;
}
