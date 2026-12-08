"use client";

import { Component, useLayoutEffect, useMemo, useRef, type ReactNode } from "react";
import * as THREE from "three";
import { useGLTF } from "@react-three/drei";
import { KIT, type KitFile, type KitName } from "@/lib/city/kit";
import type { KitItem } from "@/lib/city/generate";
import { applyCityGlow, type GlowUniforms } from "./cityNight";

/** Kenney kits (CC0), packed by scripts/pack-kits.py. */
export const KIT_URL: Record<KitFile, string> = {
  cars: "/models/cars.glb",
  shops: "/models/shops.glb",
  houses: "/models/houses.glb",
};

const dummy = new THREE.Object3D();
const tint = new THREE.Color();
const noRaycast = () => null;

/** Geometry and a night-aware material for every model in one kit file. */
export function useKit(file: KitFile, uniforms: GlowUniforms | null) {
  const gltf = useGLTF(KIT_URL[file], false);
  return useMemo(() => {
    const geometries = new Map<string, THREE.BufferGeometry>();
    let source: THREE.MeshStandardMaterial | null = null;
    gltf.scene.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      geometries.set(mesh.name || o.name, mesh.geometry);
      source = mesh.material as THREE.MeshStandardMaterial;
    });
    const material = (source as THREE.MeshStandardMaterial | null)?.clone() ?? new THREE.MeshStandardMaterial();
    if (uniforms) applyCityGlow(material, uniforms, { windows: 1.6, facade: 0 });
    return { geometries, material };
  }, [gltf, uniforms]);
}

/** All copies of one model, in one draw call. */
function KitGroup({ geometry, material, items, cast }: { geometry: THREE.BufferGeometry; material: THREE.Material; items: KitItem[]; cast: boolean }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = mesh.current;
    if (!m) return;
    items.forEach((it, i) => {
      dummy.position.set(it.x, 0, it.z);
      dummy.rotation.set(0, it.rotY, 0);
      dummy.scale.setScalar(it.scale);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
      m.setColorAt(i, tint.set(it.tint ?? "#ffffff"));
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.computeBoundingSphere();
  }, [items]);
  return <instancedMesh ref={mesh} args={[geometry, material, items.length]} castShadow={cast} receiveShadow raycast={noRaycast} />;
}

function KitFileModels({ file, items, uniforms, y }: { file: KitFile; items: KitItem[]; uniforms: GlowUniforms; y: number }) {
  // Parked cars should not light their windows up at night.
  const kit = useKit(file, file === "cars" ? null : uniforms);
  const groups = useMemo(() => {
    const by = new Map<KitName, KitItem[]>();
    for (const it of items) by.set(it.model, [...(by.get(it.model) ?? []), it]);
    return [...by.entries()];
  }, [items]);
  return (
    <group position-y={y}>
      {groups.map(([model, list]) => {
        const geometry = kit.geometries.get(model);
        if (!geometry) return null;
        return <KitGroup key={model} geometry={geometry} material={kit.material} items={list} cast={!model.startsWith("tree")} />;
      })}
    </group>
  );
}

/** Every Kenney model the city plan places, grouped by kit file and model. */
export function KitModels({ items, uniforms, y }: { items: KitItem[]; uniforms: GlowUniforms; y: number }) {
  const byFile = useMemo(() => {
    const out: Record<KitFile, KitItem[]> = { cars: [], shops: [], houses: [] };
    for (const it of items) out[KIT[it.model].file].push(it);
    return out;
  }, [items]);
  return (
    <>
      {(Object.keys(byFile) as KitFile[]).map((file) =>
        byFile[file].length ? <KitFileModels key={file} file={file} items={byFile[file]} uniforms={uniforms} y={y} /> : null,
      )}
    </>
  );
}

/** If the model files fail to load, the board and the code-made city still show. */
export class KitBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: unknown) {
    console.warn("City models could not be loaded; showing the city without them.", error);
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

for (const url of Object.values(KIT_URL)) useGLTF.preload(url, false);
