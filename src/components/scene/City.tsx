"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import type { ThreeEvent } from "@react-three/fiber";
import { Text } from "@react-three/drei";
import { gsap } from "gsap";
import { PALETTE, SCENE } from "@/config";
import { layoutCity, morphTargets, type MorphEntry } from "@/lib/skyline/layout";
import { applyNightWindows, createNightUniforms } from "./nightMaterial";
import type { Day, YearData } from "@/lib/skyline/types";

/** Enough instances for two years' union of grid positions (54 week columns × 7 days). */
export const CAPACITY = 54 * 7;

const dummy = new THREE.Object3D();
const BUILDING = new THREE.Color(PALETTE.building);
const STUB = new THREE.Color(PALETTE.stub);
const HOVER = new THREE.Color("#D3DCE3");

type Props = {
  year: YearData;
  login: string;
  night: boolean;
  reducedMotion: boolean;
  onHover: (day: Day | null) => void;
};

/**
 * Every building is one instance of a single box (one draw call). The first year
 * rises week by week; later years morph each grid position from its current
 * height to the new one.
 */
export function City({ year, login, night, reducedMotion, onHover }: Props) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const layout = useMemo(() => layoutCity(year), [year]);
  const [entries, setEntries] = useState<MorphEntry[]>([]);
  const current = useRef<Map<string, number>>(new Map()); // key → height on screen now
  const hovered = useRef<number | null>(null);
  const first = useRef(true);

  const geometry = useMemo(() => {
    const g = new THREE.BoxGeometry(SCENE.footprint, 1, SCENE.footprint);
    g.translate(0, 0.5, 0); // scale from the plinth up
    g.setAttribute("aActivity", new THREE.InstancedBufferAttribute(new Float32Array(CAPACITY), 1));
    return g;
  }, []);

  const uniforms = useMemo(createNightUniforms, []);
  const material = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.88, metalness: 0 });
    applyNightWindows(m, uniforms);
    return m;
  }, [uniforms]);

  // Fade the windows in and out
  useEffect(() => {
    const tween = gsap.to(uniforms.uNight, { value: night ? 1 : 0, duration: reducedMotion ? 0 : 0.8, ease: "power2.inOut" });
    return () => {
      tween.kill();
    };
  }, [night, reducedMotion, uniforms]);

  const paint = useCallback((list: MorphEntry[]) => {
    const m = mesh.current;
    if (!m) return;
    list.forEach((e, i) => m.setColorAt(i, i === hovered.current ? HOVER : e.day && e.day.count > 0 ? BUILDING : STUB));
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, []);

  const write = useCallback((list: MorphEntry[], heights: number[]) => {
    const m = mesh.current;
    if (!m) return;
    list.forEach((e, i) => {
      dummy.position.set(e.x, 0, e.z);
      dummy.scale.set(1, Math.max(0.001, heights[i]), 1);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
      current.current.set(e.key, heights[i]);
    });
    m.count = list.length;
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
  }, []);

  useEffect(() => {
    // Morph from whatever is on screen now (smooth even if a previous morph was interrupted)
    const onScreen = [...current.current.entries()].map(([key, height]) => {
      const [w, d] = key.split("-").map(Number);
      return { key, height, x: 0, z: 0, day: { date: "", count: 0, weekday: d, week: w } };
    });
    const prevPositions = new Map(entries.map((e) => [e.key, e]));
    const list = morphTargets(
      onScreen.map((s) => ({ ...s, x: prevPositions.get(s.key)?.x ?? 0, z: prevPositions.get(s.key)?.z ?? 0 })),
      layout.slots,
    ).filter((e) => e.to > 0 || e.from > 0.002);
    setEntries(list);
    hovered.current = null;
    paint(list);

    // Window activity per building: busier days light more windows at night
    const activity = geometry.getAttribute("aActivity") as THREE.InstancedBufferAttribute;
    list.forEach((e, i) => activity.setX(i, e.day ? Math.min(1, e.day.count / layout.max) : 0));
    activity.needsUpdate = true;

    const isRise = first.current;
    first.current = false;
    const from = list.map((e) => (isRise ? 0 : e.from));
    const to = list.map((e) => e.to);

    if (reducedMotion) {
      write(list, to);
      return;
    }
    const p = { t: 0 };
    const tween = gsap.to(p, {
      t: 1,
      duration: isRise ? 2.6 : 1.1,
      ease: isRise ? "none" : "expo.inOut",
      onUpdate: () =>
        write(
          list,
          list.map((e, i) => {
            if (!isRise) return from[i] + (to[i] - from[i]) * p.t;
            const start = ((e.day?.week ?? 0) / Math.max(1, year.weeks)) * 0.55;
            const local = Math.min(1, Math.max(0, (p.t - start) / 0.45));
            return to[i] * (1 - Math.pow(1 - local, 4));
          }),
        ),
    });
    return () => {
      tween.kill();
    };
    // Runs when the year (layout) changes; `entries` is read as the previous state on purpose.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layout, reducedMotion]);

  const onMove = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    const id = e.instanceId;
    if (id === undefined || id === hovered.current) return;
    hovered.current = entries[id]?.day ? id : null;
    paint(entries);
    onHover(entries[id]?.day ?? null);
  };

  const onOut = () => {
    hovered.current = null;
    paint(entries);
    onHover(null);
  };

  return (
    <group>
      <instancedMesh
        ref={mesh}
        args={[geometry, material, CAPACITY]}
        castShadow
        receiveShadow
        onPointerMove={onMove}
        onPointerOut={onOut}
      >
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
