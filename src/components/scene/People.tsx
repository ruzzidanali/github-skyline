"use client";

import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import type { CityPlan, Density } from "@/lib/city/generate";
import { HIP, personHead, personLeg, personTop } from "@/lib/city/figures";
import { makePeople, WALK_OFFSET, type Ground } from "@/lib/city/people";
import { carPose } from "@/lib/city/traffic";
import { toGeometry } from "./Landmarks";
import { Y } from "./instances";

const noRaycast = () => null;
/** Height of each kind of ground above the city floor. */
const GROUND: Record<Ground, number> = { pavement: Y.lot, plaza: Y.plaza + 0.02, park: Y.lot + 0.03 };
/** People face +z; the walking maths turns a model that faces +x. */
const MODEL_TURN = Math.PI / 2;

type Props = { plan: CityPlan; density: Density; reducedMotion: boolean };

/**
 * Everyone in the city: walkers swinging their legs along the pavements, park paths and round
 * the board, plus small groups standing and chatting. Four instanced meshes in all.
 */
export function People({ plan, density, reducedMotion }: Props) {
  const { walkers, standers } = useMemo(() => makePeople(plan, density), [plan, density]);
  const total = walkers.length + standers.length;
  const geo = useMemo(() => ({ top: toGeometry(personTop()), head: toGeometry(personHead()), leg: toGeometry(personLeg()) }), []);
  const material = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }), []);
  const refs = { top: useRef<THREE.InstancedMesh>(null), head: useRef<THREE.InstancedMesh>(null), legL: useRef<THREE.InstancedMesh>(null), legR: useRef<THREE.InstancedMesh>(null) };
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const color = useMemo(() => new THREE.Color(), []);
  const clock = useRef(0);
  const painted = useRef(false);

  useFrame((_, dt) => {
    if (!reducedMotion) clock.current += Math.min(dt, 0.1);
    const t = clock.current;
    const { top, head, legL, legR } = { top: refs.top.current, head: refs.head.current, legL: refs.legL.current, legR: refs.legR.current };
    if (!top || !head || !legL || !legR) return;

    const place = (i: number, x: number, y: number, z: number, rot: number, swing: number, look: { shirt: string; pants: string; skin: string }) => {
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, rot, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      top.setMatrixAt(i, dummy.matrix);
      head.setMatrixAt(i, dummy.matrix);
      const sin = Math.sin(rot);
      const cos = Math.cos(rot);
      for (const [mesh, side, a] of [[legL, -1, swing], [legR, 1, -swing]] as const) {
        const lx = side * 0.03;
        dummy.position.set(x + cos * lx, y + HIP, z - sin * lx);
        dummy.rotation.set(a, rot, 0, "YXZ");
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      if (!painted.current) {
        top.setColorAt(i, color.set(look.shirt));
        head.setColorAt(i, color.set(look.skin));
        legL.setColorAt(i, color.set(look.pants));
        legR.setColorAt(i, color.set(look.pants));
      }
    };

    walkers.forEach((w, i) => {
      const p = carPose(w.loop, w.dir, w.offset + w.speed * t, WALK_OFFSET);
      const stride = Math.sin(w.phase + t * w.speed * 16);
      place(i, p.x, GROUND[w.ground] + Math.abs(stride) * 0.008, p.z, p.rotY + MODEL_TURN, stride * 0.5, w);
    });
    standers.forEach((s, k) => place(walkers.length + k, s.x, GROUND[s.ground], s.z, s.rotY, 0, s));

    for (const m of [top, head, legL, legR]) {
      m.instanceMatrix.needsUpdate = true;
      if (!painted.current && m.instanceColor) m.instanceColor.needsUpdate = true;
    }
    painted.current = true;
  });

  return (
    <group>
      <instancedMesh ref={refs.top} args={[geo.top, material, total]} castShadow frustumCulled={false} raycast={noRaycast} />
      <instancedMesh ref={refs.head} args={[geo.head, material, total]} frustumCulled={false} raycast={noRaycast} />
      <instancedMesh ref={refs.legL} args={[geo.leg, material, total]} frustumCulled={false} raycast={noRaycast} />
      <instancedMesh ref={refs.legR} args={[geo.leg, material, total]} frustumCulled={false} raycast={noRaycast} />
    </group>
  );
}
