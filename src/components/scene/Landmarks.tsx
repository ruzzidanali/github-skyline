"use client";

import { useMemo } from "react";
import * as THREE from "three";
import type { MeshData } from "@/lib/city/mesh";
import { LANDMARKS } from "@/lib/city/landmarks";
import { SPECIALS } from "@/lib/city/specials";
import type { Landmark, Special } from "@/lib/city/generate";
import { applyCityGlow, type GlowUniforms } from "./cityNight";

const noRaycast = () => null;

export function toGeometry(m: MeshData): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(m.positions, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(m.normals, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(m.colors, 3));
  g.computeBoundingSphere();
  return g;
}

/** Vertex-coloured material that lights its glass at night; `facade` floodlights the whole surface. */
export function useCodeMaterial(uniforms: GlowUniforms, facade: number, roughness = 0.55, metalness = 0.1) {
  return useMemo(() => {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness, metalness });
    applyCityGlow(m, uniforms, { windows: 1.3, facade });
    return m;
  }, [uniforms, facade, roughness, metalness]);
}

/** KLCC, Merdeka 118, TRX and KL Tower: one mesh each, floodlit at night. */
export function Landmarks({ landmarks, uniforms, y }: { landmarks: Landmark[]; uniforms: GlowUniforms; y: number }) {
  const material = useCodeMaterial(uniforms, 0.45, 0.35, 0.35);
  const meshes = useMemo(() => landmarks.map((l) => ({ l, geometry: toGeometry(LANDMARKS[l.kind]()) })), [landmarks]);
  return (
    <group position-y={y}>
      {meshes.map(({ l, geometry }) => (
        <mesh key={l.kind} geometry={geometry} material={material} position={[l.x, l.base, l.z]} castShadow receiveShadow raycast={noRaycast} />
      ))}
    </group>
  );
}

/** School, hospital, mall and mosque. */
export function SpecialBuildings({ specials, uniforms, y }: { specials: Special[]; uniforms: GlowUniforms; y: number }) {
  const material = useCodeMaterial(uniforms, 0, 0.75, 0.05);
  const meshes = useMemo(() => specials.map((s) => ({ s, geometry: toGeometry(SPECIALS[s.kind](s.w, s.d)) })), [specials]);
  return (
    <group position-y={y}>
      {meshes.map(({ s, geometry }) => (
        <mesh key={`${s.kind}-${s.x}`} geometry={geometry} material={material} position={[s.x, 0, s.z]} rotation-y={s.rotY} castShadow receiveShadow raycast={noRaycast} />
      ))}
    </group>
  );
}
