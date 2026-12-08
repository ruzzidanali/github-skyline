"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { gsap } from "gsap";
import { CITY_PALETTE, SCENE } from "@/config";
import { generateCity, type Density } from "@/lib/city/generate";
import { createGlowUniforms } from "./cityNight";
import { env } from "@/lib/env/store";
import { KitBoundary, KitModels } from "./Kit";
import { Landmarks, SpecialBuildings } from "./Landmarks";
import { Nature } from "./Nature";
import { Outskirts } from "./Outskirts";
import { Transit } from "./Transit";
import { People } from "./People";
import { Instances, unitBox, Y, type Item } from "./instances";

/** Phones get a smaller city with fewer cars. */
export function useDensity(): Density {
  const [density] = useState<Density>(() =>
    typeof window !== "undefined" && window.matchMedia("(max-width: 767px)").matches ? "lite" : "full",
  );
  return density;
}

type Props = { density: Density; night: boolean; reducedMotion: boolean };

/**
 * The city around the board: roads and pavements, Kenney shops, houses, towers, trees and
 * parked cars, the code-made school, hospital, mall and mosque, KL's landmarks, and the hills,
 * lakes, waterfall and fountain. Scenery only, and the same on every visit.
 */
export function Surroundings({ density, night, reducedMotion }: Props) {
  const plan = useMemo(() => generateCity(density), [density]);

  // One night fade shared by every glowing material in the city.
  const uniforms = useMemo(createGlowUniforms, []);
  useEffect(() => {
    const tween = gsap.to(uniforms.uNight, { value: night ? 1 : 0, duration: reducedMotion ? 0 : 0.8, ease: "power2.inOut" });
    return () => {
      tween.kill();
    };
  }, [night, reducedMotion, uniforms]);

  const geo = useMemo(() => ({ box: unitBox(), sphere: new THREE.SphereGeometry(0.5, 10, 8) }), []);
  const mat = useMemo(
    () => ({
      flat: new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.95 }),
      lampGlow: new THREE.MeshStandardMaterial({ color: "#f3ead6", emissive: CITY_PALETTE.lamp, emissiveIntensity: 0, roughness: 0.6 }),
    }),
    [],
  );

  // Street lamps glow with the night fade.
  // Wet roads in the rain: shinier, a touch metallic, so the lights reflect.
  useFrame(() => {
    mat.lampGlow.emissiveIntensity = uniforms.uNight.value * 2.2;
    mat.flat.roughness = 0.95 - 0.55 * env.rain;
    mat.flat.metalness = 0.2 * env.rain;
  });

  const layers = useMemo(() => {
    const flat = (r: { x: number; z: number; w: number; d: number }, y: number, h: number, c: string): Item => ({ ...r, y, h, color: c });
    const ground: Item[] = [
      { x: 0, y: 0, z: 0, w: 2 * 120, h: Y.ground, d: 2 * 90, color: CITY_PALETTE.ground },
      ...plan.roads.map((r) => flat(r, Y.road, 0.02, CITY_PALETTE.road)),
      ...plan.markings.map((r) => flat(r, Y.marking, 0.004, CITY_PALETTE.marking)),
      flat(plan.plaza, Y.plaza, 0.02, CITY_PALETTE.pavement),
      ...plan.pavements.map((r) => flat(r, Y.pavement, 0.08, CITY_PALETTE.pavement)),
      ...plan.courts.map((r) => flat(r, Y.lot, 0.012, "#CFC8BA")),
      ...plan.parks.map((r) => flat(r, Y.lot, 0.03, CITY_PALETTE.grass)),
      ...plan.carparks.map((r) => flat(r, Y.lot, 0.01, CITY_PALETTE.carpark)),
    ];
    const posts: Item[] = plan.lamps.map((l) => ({ x: l.x, y: Y.plaza, z: l.z, w: 0.06, h: 1.1, d: 0.06, color: "#55595f" }));
    const heads: Item[] = plan.lamps.map((l) => ({ x: l.x, y: Y.plaza + 1.05, z: l.z, w: 0.22, h: 0.22, d: 0.22, color: "#ffffff" }));
    return { ground, posts, heads };
  }, [plan]);

  return (
    <group position-y={-SCENE.plinth}>
      <Instances items={layers.ground} geometry={geo.box} material={mat.flat} />
      <Instances items={layers.posts} geometry={geo.box} material={mat.flat} />
      <Instances items={layers.heads} geometry={geo.sphere} material={mat.lampGlow} receive={false} />
      <Nature nature={plan.nature} uniforms={uniforms} reducedMotion={reducedMotion} y={0} />
      <Landmarks landmarks={plan.landmarks} uniforms={uniforms} y={Y.lot} />
      <SpecialBuildings specials={plan.specials} uniforms={uniforms} y={Y.lot} />
      <Outskirts density={density} uniforms={uniforms} reducedMotion={reducedMotion} />
      <Transit density={density} uniforms={uniforms} reducedMotion={reducedMotion} />
      <People plan={plan} density={density} reducedMotion={reducedMotion} />
      <KitBoundary>
        <Suspense fallback={null}>
          <KitModels items={plan.kit} uniforms={uniforms} y={Y.lot} />
        </Suspense>
      </KitBoundary>
    </group>
  );
}
