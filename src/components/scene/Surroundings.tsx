"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { gsap } from "gsap";
import { CITY_PALETTE, SCENE } from "@/config";
import { generateCity, type Density } from "@/lib/city/generate";
import { pick, mulberry32 } from "@/lib/city/random";
import { applyNightWindows, createNightUniforms, type NightUniforms } from "./nightMaterial";

/** Phones get a smaller city with fewer cars. */
export function useDensity(): Density {
  const [density] = useState<Density>(() =>
    typeof window !== "undefined" && window.matchMedia("(max-width: 767px)").matches ? "lite" : "full",
  );
  return density;
}

/** One box (or other shape) per item, all drawn in a single call. `y` is the base. */
export type Item = { x: number; y: number; z: number; w: number; h: number; d: number; color: string; rotY?: number };

const dummy = new THREE.Object3D();
const color = new THREE.Color();
/** City meshes never take pointer events, so tooltips stay on the board. */
const noRaycast = () => null;

export function unitBox(): THREE.BoxGeometry {
  const g = new THREE.BoxGeometry(1, 1, 1);
  g.translate(0, 0.5, 0);
  return g;
}

/** A triangular prism, ridge along z, base 1 × 1 sitting on y = 0. */
function prism(): THREE.BufferGeometry {
  const shape = new THREE.Shape([new THREE.Vector2(-0.5, 0), new THREE.Vector2(0.5, 0), new THREE.Vector2(0, 1)]);
  const g = new THREE.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false });
  g.translate(0, 0, -0.5);
  return g;
}

export function Instances({
  items,
  geometry,
  material,
  cast = false,
  receive = true,
}: {
  items: Item[];
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  cast?: boolean;
  receive?: boolean;
}) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = mesh.current;
    if (!m) return;
    items.forEach((it, i) => {
      dummy.position.set(it.x, it.y, it.z);
      dummy.rotation.set(0, it.rotY ?? 0, 0);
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
  return (
    <instancedMesh
      ref={mesh}
      args={[geometry, material, items.length]}
      castShadow={cast}
      receiveShadow={receive}
      raycast={noRaycast}
    />
  );
}

/** Ground-level layer heights, from the city floor up. */
const Y = { ground: 0.002, road: 0.004, marking: 0.025, plaza: 0.004, pavement: 0.004, lot: 0.084, base: 0.084 };

type Props = { density: Density; night: boolean; reducedMotion: boolean };

/**
 * The coloured city around the board: roads, pavements, shophouses, houses,
 * offices, parks, car parks, trees and street lamps. Scenery only, and the
 * same on every visit.
 */
export function Surroundings({ density, night, reducedMotion }: Props) {
  const plan = useMemo(() => generateCity(density), [density]);

  // Shared night-window uniforms for every city building.
  const uniforms = useMemo<NightUniforms>(createNightUniforms, []);
  useEffect(() => {
    const tween = gsap.to(uniforms.uNight, { value: night ? 1 : 0, duration: reducedMotion ? 0 : 0.8, ease: "power2.inOut" });
    return () => {
      tween.kill();
    };
  }, [night, reducedMotion, uniforms]);

  const geo = useMemo(() => ({ box: unitBox(), prism: prism(), cone: coneGeometry(), sphere: new THREE.SphereGeometry(0.5, 10, 8) }), []);
  const mat = useMemo(() => {
    const flat = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.95 });
    const walls = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.85 });
    applyNightWindows(walls, uniforms);
    const lampGlow = new THREE.MeshStandardMaterial({ color: "#f3ead6", emissive: CITY_PALETTE.lamp, emissiveIntensity: 0, roughness: 0.6 });
    return { flat, walls, lampGlow };
  }, [uniforms]);

  // Lamps glow with the night fade.
  useFrame(() => {
    mat.lampGlow.emissiveIntensity = uniforms.uNight.value * 2.2;
  });

  const layers = useMemo(() => {
    const flat = (r: { x: number; z: number; w: number; d: number }, y: number, h: number, c: string): Item => ({ ...r, y, h, color: c });
    const ground: Item[] = [
      { x: 0, y: 0, z: 0, w: 2 * 120, h: Y.ground, d: 2 * 90, color: CITY_PALETTE.ground },
      ...plan.roads.map((r) => flat(r, Y.road, 0.02, CITY_PALETTE.road)),
      ...plan.markings.map((r) => flat(r, Y.marking, 0.004, CITY_PALETTE.marking)),
      flat(plan.plaza, Y.plaza, 0.02, CITY_PALETTE.pavement),
      ...plan.pavements.map((r) => flat(r, Y.pavement, 0.08, CITY_PALETTE.pavement)),
      ...plan.parks.map((r) => flat(r, Y.lot, 0.03, CITY_PALETTE.grass)),
      ...plan.carparks.map((r) => flat(r, Y.lot, 0.01, CITY_PALETTE.carpark)),
    ];

    const near: Item[] = [];
    const far: Item[] = [];
    const roofs: Item[] = [];
    const pitched: Item[] = [];
    const activity: number[] = [];
    const nearActivity: number[] = [];
    for (const b of plan.buildings) {
      const item = { x: b.x, y: Y.base, z: b.z, w: b.w, h: b.h, d: b.d, color: b.color };
      (b.cast ? near : far).push(item);
      (b.cast ? nearActivity : activity).push(b.activity);
      if (b.roof === "flat") {
        roofs.push({ x: b.x, y: Y.base + b.h, z: b.z, w: b.w + 0.08, h: 0.08, d: b.d + 0.08, color: b.roofColor });
      } else {
        const alongX = b.w > b.d;
        pitched.push({
          x: b.x,
          y: Y.base + b.h,
          z: b.z,
          w: (alongX ? b.d : b.w) + 0.16,
          h: 0.55,
          d: (alongX ? b.w : b.d) + 0.16,
          rotY: alongX ? Math.PI / 2 : 0,
          color: b.roofColor,
        });
      }
    }

    const rng = mulberry32(7);
    const trunks: Item[] = plan.trees.map((t) => ({ x: t.x, y: Y.lot, z: t.z, w: 0.12 * t.s, h: 0.45 * t.s, d: 0.12 * t.s, color: CITY_PALETTE.trunk }));
    const leaves: Item[] = plan.trees.map((t) => ({
      x: t.x,
      y: Y.lot + 0.3 * t.s,
      z: t.z,
      w: 0.9 * t.s,
      h: 1.2 * t.s,
      d: 0.9 * t.s,
      rotY: rng() * Math.PI,
      color: pick(rng, CITY_PALETTE.leaves),
    }));

    const posts: Item[] = plan.lamps.map((l) => ({ x: l.x, y: Y.plaza, z: l.z, w: 0.06, h: 1.1, d: 0.06, color: "#55595f" }));
    const heads: Item[] = plan.lamps.map((l) => ({ x: l.x, y: Y.plaza + 1.05, z: l.z, w: 0.22, h: 0.22, d: 0.22, color: "#ffffff" }));

    return { ground, near, far, roofs, pitched, trunks, leaves, posts, heads, activity, nearActivity };
  }, [plan]);

  // Each building mesh needs its own geometry, because the window shader reads a per-instance attribute.
  const nearGeo = useMemo(() => withActivity(unitBox(), layers.nearActivity), [layers]);
  const farGeo = useMemo(() => withActivity(unitBox(), layers.activity), [layers]);

  return (
    <group position-y={-SCENE.plinth}>
      <Instances items={layers.ground} geometry={geo.box} material={mat.flat} />
      <Instances items={layers.near} geometry={nearGeo} material={mat.walls} cast />
      <Instances items={layers.far} geometry={farGeo} material={mat.walls} />
      <Instances items={layers.roofs} geometry={geo.box} material={mat.flat} />
      <Instances items={layers.pitched} geometry={geo.prism} material={mat.flat} cast />
      <Instances items={layers.trunks} geometry={geo.box} material={mat.flat} />
      <Instances items={layers.leaves} geometry={geo.cone} material={mat.flat} cast />
      <Instances items={layers.posts} geometry={geo.box} material={mat.flat} />
      <Instances items={layers.heads} geometry={geo.sphere} material={mat.lampGlow} receive={false} />
      <ParkedCars cars={plan.parked} />
    </group>
  );
}

function coneGeometry(): THREE.BufferGeometry {
  const g = new THREE.ConeGeometry(0.5, 1, 7);
  g.translate(0, 0.5, 0);
  return g;
}

function withActivity(g: THREE.BufferGeometry, values: number[]): THREE.BufferGeometry {
  g.setAttribute("aActivity", new THREE.InstancedBufferAttribute(new Float32Array(values), 1));
  return g;
}

/** Car body + cabin parts, model facing +x. Shared with the moving traffic. */
export const CAR = { body: { w: 0.9, h: 0.28, d: 0.44 }, cabin: { w: 0.48, h: 0.22, d: 0.4, x: -0.05 }, lift: 0.06 };

function ParkedCars({ cars }: { cars: { x: number; z: number; rot: number; color: string }[] }) {
  const geo = useMemo(unitBox, []);
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.5, metalness: 0.1 }), []);
  const items = useMemo(() => {
    const out: Item[] = [];
    for (const c of cars) {
      const y = Y.lot + 0.01 + CAR.lift;
      out.push({ x: c.x, y, z: c.z, w: CAR.body.w, h: CAR.body.h, d: CAR.body.d, rotY: c.rot, color: c.color });
      const cx = c.x + Math.cos(c.rot) * CAR.cabin.x;
      const cz = c.z - Math.sin(c.rot) * CAR.cabin.x;
      out.push({ x: cx, y: y + CAR.body.h, z: cz, w: CAR.cabin.w, h: CAR.cabin.h, d: CAR.cabin.d, rotY: c.rot, color: "#2b3036" });
    }
    return out;
  }, [cars]);
  return <Instances items={items} geometry={geo} material={mat} />;
}
