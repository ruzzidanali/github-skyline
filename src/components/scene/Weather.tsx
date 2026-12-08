"use client";

import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { env } from "@/lib/env/store";
import type { Density } from "@/lib/city/generate";

const noRaycast = () => null;
/** Rain falls in a box around what the camera looks at. */
const BOX = { half: 36, height: 30 };
const FALL = 26;
const RAINBOW = ["#E8505B", "#F39A45", "#F6D04D", "#6CC56A", "#4FA3E0", "#5B6FD8", "#9A64C8"];

type Props = { rainTarget: number; night: boolean; reducedMotion: boolean; density: Density };

/**
 * The afternoon thunderstorm: rain streaks, lightning flashes (with a thunder count for the
 * sound), and a rainbow when the rain stops in daylight.
 */
export function Weather({ rainTarget, night, reducedMotion, density }: Props) {
  const controls = useThree((s) => s.controls) as unknown as { target: THREE.Vector3 } | null;
  const count = density === "full" ? 2400 : 900;
  const drops = useMemo(() => {
    const p = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      p[i * 3] = (Math.random() * 2 - 1) * BOX.half;
      p[i * 3 + 1] = Math.random() * BOX.height;
      p[i * 3 + 2] = (Math.random() * 2 - 1) * BOX.half;
    }
    return p;
  }, [count]);
  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 6), 3));
    return g;
  }, [count]);
  const material = useMemo(() => new THREE.LineBasicMaterial({ color: "#C9D6E2", transparent: true, opacity: 0, depthWrite: false }), []);
  const lines = useRef<THREE.LineSegments>(null);
  const nextBolt = useRef(3);
  const wasRaining = useRef(false);
  const rainbowTimer = useRef(0);
  const rainbowMats = useMemo(() => RAINBOW.map((c) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0, depthWrite: false, fog: false, side: THREE.DoubleSide })), []);
  const rainbowGeo = useMemo(() => RAINBOW.map((_, i) => new THREE.TorusGeometry(70 - i * 1.6, 0.8, 6, 64, Math.PI)), []);

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.1);
    // Ease the rain toward its target over a few seconds (instantly with reduced motion).
    env.rain = reducedMotion ? rainTarget : env.rain + (rainTarget - env.rain) * (1 - Math.exp(-dt * 0.6));
    if (Math.abs(env.rain - rainTarget) < 0.002) env.rain = rainTarget;

    // Lightning in heavy rain: a bright flash, and a thunderclap for the soundscape to play.
    env.flash = Math.max(0, env.flash - dt * 5);
    if (env.rain > 0.6 && !reducedMotion) {
      nextBolt.current -= dt;
      if (nextBolt.current <= 0) {
        env.flash = 1;
        env.thunder += 1;
        nextBolt.current = 4 + Math.random() * 9;
      }
    }

    // A rainbow when the rain clears and the sun is out.
    const raining = env.rain > 0.5;
    if (wasRaining.current && env.rain < 0.15) {
      wasRaining.current = false;
      if (!night) rainbowTimer.current = 45;
    }
    if (raining) wasRaining.current = true;
    rainbowTimer.current = Math.max(0, rainbowTimer.current - dt);
    const r = rainbowTimer.current;
    env.rainbow = night ? 0 : Math.min(1, r / 6, (45 - r) / 4);
    rainbowMats.forEach((m) => (m.opacity = env.rainbow * 0.32));

    // Rain streaks.
    material.opacity = env.rain * (night ? 0.35 : 0.5);
    material.color.set(night ? "#6F7F90" : "#C9D6E2");
    const line = lines.current;
    if (!line) return;
    line.visible = env.rain > 0.01;
    if (!line.visible) return;
    const t = controls?.target;
    line.position.set(t?.x ?? 0, 0, t?.z ?? 0);
    const pos = geometry.attributes.position.array as Float32Array;
    const n = Math.floor(count * env.rain);
    for (let i = 0; i < count; i++) {
      if (!reducedMotion) {
        drops[i * 3 + 1] -= FALL * dt;
        if (drops[i * 3 + 1] < 0) drops[i * 3 + 1] += BOX.height;
      }
      const x = drops[i * 3];
      const y = i < n ? drops[i * 3 + 1] : -100; // hide the drops a light shower doesn't need
      const z = drops[i * 3 + 2];
      pos.set([x, y, z, x + 0.12, y + 0.7, z], i * 6);
    }
    geometry.attributes.position.needsUpdate = true;
  });

  return (
    <>
      <lineSegments ref={lines} geometry={geometry} material={material} frustumCulled={false} raycast={noRaycast} />
      <group position={[40, -8, -150]}>
        {rainbowGeo.map((g, i) => (
          <mesh key={i} geometry={g} material={rainbowMats[i]} raycast={noRaycast} />
        ))}
      </group>
    </>
  );
}
