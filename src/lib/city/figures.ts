import { box, emptyMesh, lathe, type MeshData } from "./mesh";

/**
 * People, in parts so they can be tinted and animated: the top (shirt and arms, white so it takes
 * the shirt colour), the head (skin and hair, darkened per person for skin tone), and one leg
 * hanging from the hip at y = 0 (white, takes the trouser colour). About 0.42 tall standing.
 */

export const HIP = 0.17;

export function personTop(): MeshData {
  const m = emptyMesh();
  box(m, 0, HIP, 0, 0.12, 0.15, 0.07, "#FFFFFF");
  for (const s of [-1, 1]) box(m, s * 0.075, HIP + 0.02, 0, 0.03, 0.12, 0.04, "#FFFFFF");
  return m;
}

export function personHead(): MeshData {
  const m = emptyMesh();
  box(m, 0, HIP + 0.15, 0, 0.035, 0.02, 0.035, "#F1C9A5");
  lathe(m, [[0.01, HIP + 0.165], [0.042, HIP + 0.18], [0.045, HIP + 0.21], [0.035, HIP + 0.235], [0.005, HIP + 0.245]], 8, "#F1C9A5");
  // Hair on top and at the back.
  lathe(m, [[0.04, HIP + 0.22], [0.046, HIP + 0.232], [0.03, HIP + 0.25], [0.005, HIP + 0.255]], 8, "#2A2320");
  box(m, 0, HIP + 0.19, -0.03, 0.07, 0.05, 0.02, "#2A2320");
  // Hands at the end of the arms.
  for (const s of [-1, 1]) box(m, s * 0.075, HIP, 0, 0.025, 0.025, 0.025, "#F1C9A5");
  return m;
}

/** One leg (with its shoe), hanging down from the hip joint at the origin. */
export function personLeg(): MeshData {
  const m = emptyMesh();
  box(m, 0, -HIP + 0.02, 0, 0.045, HIP - 0.02, 0.05, "#FFFFFF");
  box(m, 0, -HIP, 0.01, 0.045, 0.02, 0.07, "#22252A");
  return m;
}
