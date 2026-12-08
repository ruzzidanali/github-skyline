"use client";

import { Suspense, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { SCENE } from "@/config";
import { KIT } from "@/lib/city/kit";
import { KIT_SCALE, type Density } from "@/lib/city/generate";
import { BIKE_OFFSET, carPose, FLASHERS, makeBikes, makeTraffic, type Car, type VehicleName } from "@/lib/city/traffic";
import { bus, motorcycle } from "@/lib/city/vehicles";
import { toGeometry } from "./Landmarks";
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
    <>
      <KitBoundary>
        <Suspense fallback={null}>
          <Cars {...props} />
        </Suspense>
      </KitBoundary>
      <Bikes {...props} />
    </>
  );
}

/** Scooters filtering along the kerb side of every lane, each in its own colour, headlight on at night. */
function Bikes({ density, night, reducedMotion }: Props) {
  const bikes = useMemo(() => makeBikes(density), [density]);
  const geometry = useMemo(() => toGeometry(motorcycle()), []);
  const material = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.1 }), []);
  const lamp = useMemo(() => new THREE.MeshStandardMaterial({ color: "#fff6dc", emissive: "#FFE3A3", emissiveIntensity: 0 }), []);
  const box = useMemo(() => new THREE.BoxGeometry(1, 1, 1), []);
  const mesh = useRef<THREE.InstancedMesh>(null);
  const lights = useRef<THREE.InstancedMesh>(null);
  const travelled = useRef(0);
  const glow = useRef(night ? 1 : 0);
  const tint = useMemo(() => new THREE.Color(), []);
  const painted = useRef(false);

  useFrame((_, dt) => {
    if (!reducedMotion) travelled.current += Math.min(dt, 0.1);
    const target = night ? 1 : 0;
    glow.current = reducedMotion ? target : glow.current + (target - glow.current) * (1 - Math.exp(-dt * 4));
    lamp.emissiveIntensity = glow.current * 3;
    const m = mesh.current;
    if (!m) return;
    bikes.forEach((b, i) => {
      const p = carPose(b.loop, b.dir, b.offset + b.speed * travelled.current, BIKE_OFFSET);
      const rot = p.rotY + MODEL_TURN;
      dummy.position.set(p.x, ROAD_TOP, p.z);
      dummy.rotation.set(0, rot, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
      if (!painted.current) m.setColorAt(i, tint.set(b.color));
      if (lights.current) {
        dummy.position.set(p.x + Math.sin(rot) * 0.19, ROAD_TOP + 0.26, p.z + Math.cos(rot) * 0.19);
        dummy.scale.set(0.05, 0.04, 0.02);
        dummy.updateMatrix();
        lights.current.setMatrixAt(i, dummy.matrix);
      }
    });
    m.instanceMatrix.needsUpdate = true;
    if (!painted.current && m.instanceColor) {
      m.instanceColor.needsUpdate = true;
      painted.current = true;
    }
    if (lights.current) lights.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <group position-y={-SCENE.plinth}>
      <instancedMesh ref={mesh} args={[geometry, material, bikes.length]} castShadow frustumCulled={false} raycast={noRaycast} />
      <instancedMesh ref={lights} args={[box, lamp, bikes.length]} frustumCulled={false} raycast={noRaycast} />
    </group>
  );
}

function Cars({ density, night, reducedMotion }: Props) {
  const cars = useMemo(() => makeTraffic(density), [density]);
  const kit = useKit("cars", null);
  const busGeo = useMemo(() => toGeometry(bus()), []);
  const busMat = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.1 }), []);
  /** Size and scale of each vehicle, Kenney or code-made. */
  const shape = (model: VehicleName): { size: readonly [number, number, number]; scale: number } =>
    model === "bus" ? { size: [0.6, 0.72, 2.3], scale: 1 } : { size: KIT[model].size, scale: KIT_SCALE.car };
  const flashing = useMemo(() => cars.filter((c) => FLASHERS[c.model]), [cars]);
  const flash = useRef<THREE.InstancedMesh>(null);
  const flashMat = useMemo(() => new THREE.MeshBasicMaterial({ color: "#ffffff" }), []);
  const flashColor = useMemo(() => new THREE.Color(), []);
  const groups = useMemo(() => {
    const by = new Map<VehicleName, Car[]>();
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
      const { size, scale: s } = shape(model);
      const [w, h, d] = size;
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

    // Roof lights on police cars, ambulances and fire engines, flashing left/right in turn.
    const fm = flash.current;
    if (fm) {
      const phase = Math.floor(travelled.current * 4) % 2;
      flashing.forEach((c, i) => {
        const f = FLASHERS[c.model]!;
        const p = carPose(c.loop, c.dir, c.offset + c.speed * travelled.current);
        const rot = p.rotY + MODEL_TURN;
        const sin = Math.sin(rot);
        const cos = Math.cos(rot);
        const ahead = c.model === "police" ? 0 : 0.28;
        for (const side of [0, 1]) {
          const lx = (side ? 1 : -1) * 0.12;
          dummy.position.set(p.x + cos * lx + sin * ahead, ROAD_TOP + f.height, p.z - sin * lx + cos * ahead);
          dummy.rotation.set(0, rot, 0);
          dummy.scale.set(0.1, 0.05, 0.08);
          dummy.updateMatrix();
          fm.setMatrixAt(i * 2 + side, dummy.matrix);
          const on = side === phase;
          fm.setColorAt(i * 2 + side, flashColor.set(on ? f.lights[side] : "#3a3a3a"));
        }
      });
      fm.instanceMatrix.needsUpdate = true;
      if (fm.instanceColor) fm.instanceColor.needsUpdate = true;
    }
  });

  return (
    <group position-y={-SCENE.plinth}>
      {groups.map(([model, list], g) => {
        const geometry = model === "bus" ? busGeo : kit.geometries.get(model);
        if (!geometry) return null;
        return (
          <instancedMesh
            key={model}
            ref={(m) => {
              refs.current[g] = m;
            }}
            args={[geometry, model === "bus" ? busMat : kit.material, list.length]}
            castShadow
            raycast={noRaycast}
            frustumCulled={false}
          />
        );
      })}
      {flashing.length > 0 && <instancedMesh ref={flash} args={[box, flashMat, flashing.length * 2]} raycast={noRaycast} frustumCulled={false} />}
      <instancedMesh ref={head} args={[box, lights.head, cars.length]} raycast={noRaycast} frustumCulled={false} />
      <instancedMesh ref={tail} args={[box, lights.tail, cars.length]} raycast={noRaycast} frustumCulled={false} />
    </group>
  );
}
