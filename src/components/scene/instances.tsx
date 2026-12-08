"use client";

import { useLayoutEffect, useRef } from "react";
import * as THREE from "three";

const dummy = new THREE.Object3D();
const color = new THREE.Color();
/** City meshes never take pointer events, so tooltips stay on the board. */
const noRaycast = () => null;

/** One box per item, all drawn in a single call. `y` is the base. */
export type Item = { x: number; y: number; z: number; w: number; h: number; d: number; color: string };

export function unitBox(): THREE.BoxGeometry {
  const g = new THREE.BoxGeometry(1, 1, 1);
  g.translate(0, 0.5, 0);
  return g;
}

export function Instances({ items, geometry, material, receive = true }: { items: Item[]; geometry: THREE.BufferGeometry; material: THREE.Material; receive?: boolean }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = mesh.current;
    if (!m) return;
    items.forEach((it, i) => {
      dummy.position.set(it.x, it.y, it.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(it.w, it.h, it.d);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
      m.setColorAt(i, color.set(it.color));
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.computeBoundingSphere();
  }, [items]);
  if (items.length === 0) return null;
  return <instancedMesh ref={mesh} args={[geometry, material, items.length]} receiveShadow={receive} raycast={noRaycast} />;
}

/** Ground-level layer heights, from the city floor up. Buildings stand on the kerb (`lot`). */
export const Y = { ground: 0.002, road: 0.004, marking: 0.025, plaza: 0.004, pavement: 0.004, lot: 0.084 };

