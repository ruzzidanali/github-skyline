"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { SCENE } from "@/config";
import { carPose, makeTraffic } from "@/lib/city/traffic";
import type { Density } from "@/lib/city/generate";
import { CAR, unitBox } from "./Surroundings";

type Props = { density: Density; night: boolean; reducedMotion: boolean };

const dummy = new THREE.Object3D();
const color = new THREE.Color();
const noRaycast = () => null;
/** Road surface height above the city floor. */
const ROAD_TOP = 0.024;

/** Parts of a car in its own space (facing +x): [x offset, y base, w, h, d]. */
const PARTS = {
  body: [0, CAR.lift, CAR.body.w, CAR.body.h, CAR.body.d],
  cabin: [CAR.cabin.x, CAR.lift + CAR.body.h, CAR.cabin.w, CAR.cabin.h, CAR.cabin.d],
  head: [CAR.body.w / 2, CAR.lift + 0.1, 0.03, 0.08, CAR.body.d * 0.8],
  tail: [-CAR.body.w / 2, CAR.lift + 0.1, 0.03, 0.08, CAR.body.d * 0.8],
} as const;

/**
 * Cars looping the streets, keeping left. Every part is one instanced mesh;
 * headlights and tail-lights glow with Night mode. Still when reduced motion is on.
 */
export function Traffic({ density, night, reducedMotion }: Props) {
  const cars = useMemo(() => makeTraffic(density), [density]);
  const travelled = useRef(0);
  const box = useMemo(unitBox, []);
  const refs = {
    body: useRef<THREE.InstancedMesh>(null),
    cabin: useRef<THREE.InstancedMesh>(null),
    head: useRef<THREE.InstancedMesh>(null),
    tail: useRef<THREE.InstancedMesh>(null),
  };
  const mats = useMemo(
    () => ({
      body: new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.45, metalness: 0.15 }),
      cabin: new THREE.MeshStandardMaterial({ color: "#2b3036", roughness: 0.3, metalness: 0.2 }),
      head: new THREE.MeshStandardMaterial({ color: "#fff6dc", emissive: "#FFE3A3", emissiveIntensity: 0 }),
      tail: new THREE.MeshStandardMaterial({ color: "#7a1f1f", emissive: "#FF3B30", emissiveIntensity: 0 }),
    }),
    [],
  );
  const glow = useRef(night ? 1 : 0);

  useEffect(() => {
    const m = refs.body.current;
    if (!m) return;
    cars.forEach((c, i) => m.setColorAt(i, color.set(c.color)));
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [cars]);

  useFrame((_, dt) => {
    if (!reducedMotion) travelled.current += Math.min(dt, 0.1);
    const target = night ? 1 : 0;
    glow.current = reducedMotion ? target : glow.current + (target - glow.current) * (1 - Math.exp(-dt * 4));
    mats.head.emissiveIntensity = glow.current * 3;
    mats.tail.emissiveIntensity = glow.current * 2;

    cars.forEach((c, i) => {
      const p = carPose(c.loop, c.dir, c.offset + c.speed * travelled.current);
      const cos = Math.cos(p.rotY);
      const sin = Math.sin(p.rotY);
      for (const key of ["body", "cabin", "head", "tail"] as const) {
        const m = refs[key].current;
        if (!m) continue;
        const [ox, y, w, h, d] = PARTS[key];
        dummy.position.set(p.x + cos * ox, ROAD_TOP + y, p.z - sin * ox);
        dummy.rotation.set(0, p.rotY, 0);
        dummy.scale.set(w, h, d);
        dummy.updateMatrix();
        m.setMatrixAt(i, dummy.matrix);
      }
    });
    for (const key of ["body", "cabin", "head", "tail"] as const) {
      const m = refs[key].current;
      if (m) m.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group position-y={-SCENE.plinth}>
      {(["body", "cabin", "head", "tail"] as const).map((key) => (
        <instancedMesh
          key={`${key}-${cars.length}`}
          ref={refs[key]}
          args={[box, mats[key], cars.length]}
          castShadow={key === "body"}
          raycast={noRaycast}
          frustumCulled={false}
        />
      ))}
    </group>
  );
}
