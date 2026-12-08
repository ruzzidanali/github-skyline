"use client";

import { Suspense, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { SCENE } from "@/config";
import { KIT, type KitName } from "@/lib/city/kit";
import { KIT_SCALE, type Density } from "@/lib/city/generate";
import { carPose, makeTraffic, type Car } from "@/lib/city/traffic";
import { KitBoundary, useKit } from "./Kit";

type Props = { density: Density; night: boolean; reducedMotion: boolean };

const dummy = new THREE.Object3D();
const noRaycast = () => null;
/** Road surface height above the city floor. */
const ROAD_TOP = 0.024;
/** Kit cars face +z; the traffic maths turns a model that faces +x. */
const MODEL_TURN = Math.PI / 2;

/**
 * Kenney cars looping the streets, keeping left. One instanced mesh per car model, plus
 * headlights and tail-lights that glow at night. Still when reduced motion is on.
 */
export function Traffic(props: Props) {
  return (
    <KitBoundary>
      <Suspense fallback={null}>
        <Cars {...props} />
      </Suspense>
    </KitBoundary>
  );
}

function Cars({ density, night, reducedMotion }: Props) {
  const cars = useMemo(() => makeTraffic(density), [density]);
  const kit = useKit("cars", null);
  const groups = useMemo(() => {
    const by = new Map<KitName, Car[]>();
    for (const c of cars) by.set(c.model, [...(by.get(c.model) ?? []), c]);
    return [...by.entries()];
  }, [cars]);
  const refs = useRef<(THREE.InstancedMesh | null)[]>([]);
  const head = useRef<THREE.InstancedMesh>(null);
  const tail = useRef<THREE.InstancedMesh>(null);
  const travelled = useRef(0);
  const glow = useRef(night ? 1 : 0);
  const box = useMemo(() => new THREE.BoxGeometry(1, 1, 1), []);
  const lights = useMemo(
    () => ({
      head: new THREE.MeshStandardMaterial({ color: "#fff6dc", emissive: "#FFE3A3", emissiveIntensity: 0 }),
      tail: new THREE.MeshStandardMaterial({ color: "#7a1f1f", emissive: "#FF3B30", emissiveIntensity: 0 }),
    }),
    [],
  );

  useFrame((_, dt) => {
    if (!reducedMotion) travelled.current += Math.min(dt, 0.1);
    const target = night ? 1 : 0;
    glow.current = reducedMotion ? target : glow.current + (target - glow.current) * (1 - Math.exp(-dt * 4));
    lights.head.emissiveIntensity = glow.current * 3;
    lights.tail.emissiveIntensity = glow.current * 2;

    let n = 0;
    groups.forEach(([model, list], g) => {
      const mesh = refs.current[g];
      const [w, h, d] = KIT[model].size;
      const s = KIT_SCALE.car;
      list.forEach((c, i) => {
        const p = carPose(c.loop, c.dir, c.offset + c.speed * travelled.current);
        const rot = p.rotY + MODEL_TURN;
        if (mesh) {
          dummy.position.set(p.x, ROAD_TOP, p.z);
          dummy.rotation.set(0, rot, 0);
          dummy.scale.setScalar(s);
          dummy.updateMatrix();
          mesh.setMatrixAt(i, dummy.matrix);
        }
        // Lights sit on the front and back faces, in the model's own frame (+z is the front).
        const sin = Math.sin(rot);
        const cos = Math.cos(rot);
        for (const [m, dz] of [[head.current, (d * s) / 2], [tail.current, (-d * s) / 2]] as const) {
          if (!m) continue;
          dummy.position.set(p.x + sin * dz, ROAD_TOP + h * s * 0.32, p.z + cos * dz);
          dummy.rotation.set(0, rot, 0);
          dummy.scale.set(w * s * 0.75, 0.05, 0.02);
          dummy.updateMatrix();
          m.setMatrixAt(n, dummy.matrix);
        }
        n++;
      });
      if (mesh) mesh.instanceMatrix.needsUpdate = true;
    });
    if (head.current) head.current.instanceMatrix.needsUpdate = true;
    if (tail.current) tail.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <group position-y={-SCENE.plinth}>
      {groups.map(([model, list], g) => {
        const geometry = kit.geometries.get(model);
        if (!geometry) return null;
        return (
          <instancedMesh
            key={model}
            ref={(m) => {
              refs.current[g] = m;
            }}
            args={[geometry, kit.material, list.length]}
            castShadow
            raycast={noRaycast}
            frustumCulled={false}
          />
        );
      })}
      <instancedMesh ref={head} args={[box, lights.head, cars.length]} raycast={noRaycast} frustumCulled={false} />
      <instancedMesh ref={tail} args={[box, lights.tail, cars.length]} raycast={noRaycast} frustumCulled={false} />
    </group>
  );
}
