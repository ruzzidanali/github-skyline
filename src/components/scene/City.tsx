"use client";

import { useCallback, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { ThreeEvent } from "@react-three/fiber";
import { Text } from "@react-three/drei";
import { gsap } from "gsap";
import { PALETTE, SCENE } from "@/config";
import { layoutCity } from "@/lib/skyline/layout";
import type { Day, YearData } from "@/lib/skyline/types";

/** Enough instances for any year (54 week columns × 7 days). */
export const CAPACITY = 54 * 7;

const dummy = new THREE.Object3D();
const BUILDING = new THREE.Color(PALETTE.building);
const STUB = new THREE.Color(PALETTE.stub);

type Props = {
  year: YearData;
  login: string;
  reducedMotion: boolean;
  onHover: (day: Day | null) => void;
};

/** Every building is one instance of a single box, so the whole city is one draw call. */
export function City({ year, login, reducedMotion, onHover }: Props) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const layout = useMemo(() => layoutCity(year), [year]);

  const geometry = useMemo(() => {
    const g = new THREE.BoxGeometry(SCENE.footprint, 1, SCENE.footprint);
    g.translate(0, 0.5, 0); // scale from the plinth up
    return g;
  }, []);

  const write = useCallback(
    (heights: ArrayLike<number>) => {
      const m = mesh.current;
      if (!m) return;
      layout.slots.forEach((s, i) => {
        dummy.position.set(s.x, 0, s.z);
        dummy.scale.set(1, Math.max(0.001, heights[i]), 1);
        dummy.updateMatrix();
        m.setMatrixAt(i, dummy.matrix);
      });
      m.count = layout.slots.length;
      m.instanceMatrix.needsUpdate = true;
      m.computeBoundingSphere();
    },
    [layout],
  );

  // Zero days are a shade darker, like unbuilt lots on a model.
  useEffect(() => {
    const m = mesh.current;
    if (!m) return;
    layout.slots.forEach((s, i) => m.setColorAt(i, s.day.count > 0 ? BUILDING : STUB));
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [layout]);

  // Rise: buildings grow week by week, January first.
  useEffect(() => {
    const targets = layout.slots.map((s) => s.height);
    if (reducedMotion) {
      write(targets);
      return;
    }
    const progress = { t: 0 };
    const tween = gsap.to(progress, {
      t: 1,
      duration: 2.6,
      ease: "none",
      onUpdate: () => {
        write(
          layout.slots.map((s, i) => {
            const start = (s.day.week / Math.max(1, year.weeks)) * 0.55;
            const local = Math.min(1, Math.max(0, (progress.t - start) / 0.45));
            return targets[i] * (1 - Math.pow(1 - local, 4));
          }),
        );
      },
    });
    return () => {
      tween.kill();
    };
  }, [layout, reducedMotion, write, year.weeks]);

  const onMove = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    if (e.instanceId === undefined) return;
    onHover(layout.slots[e.instanceId]?.day ?? null);
  };

  return (
    <group>
      <instancedMesh
        ref={mesh}
        args={[geometry, undefined, CAPACITY]}
        castShadow
        receiveShadow
        onPointerMove={onMove}
        onPointerOut={() => onHover(null)}
      >
        <meshStandardMaterial color="#ffffff" roughness={0.88} metalness={0} />
      </instancedMesh>

      {/* Plinth */}
      <mesh position={[0, -SCENE.plinth / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[layout.width, SCENE.plinth, layout.depth]} />
        <meshStandardMaterial color={PALETTE.plinth} roughness={0.95} />
      </mesh>

      {/* Engraved label on the plinth's front edge */}
      <Text
        position={[-layout.width / 2 + 0.8, -SCENE.plinth / 2, layout.depth / 2 + 0.01]}
        fontSize={0.3}
        letterSpacing={0.12}
        color="#9b968c"
        anchorX="left"
        anchorY="middle"
      >
        {`${login.toUpperCase()}  ·  ${year.year}  ·  ${year.total.toLocaleString()} CONTRIBUTIONS`}
      </Text>

      {/* Table surface that only shows the shadow */}
      <mesh rotation-x={-Math.PI / 2} position-y={-SCENE.plinth - 0.001} receiveShadow>
        <planeGeometry args={[400, 400]} />
        <shadowMaterial opacity={0.16} />
      </mesh>
    </group>
  );
}
