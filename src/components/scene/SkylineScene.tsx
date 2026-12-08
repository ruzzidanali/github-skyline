"use client";

import { useRef } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { PALETTE } from "@/config";
import { layoutCity } from "@/lib/skyline/layout";
import type { Day, YearData } from "@/lib/skyline/types";
import { City } from "./City";
import { CameraRig } from "./CameraRig";

type Props = {
  year: YearData;
  login: string;
  mode: "studio" | "night";
  reducedMotion: boolean;
  onHover: (day: Day | null) => void;
  onCanvas?: (canvas: HTMLCanvasElement) => void;
};

/** The architect's model: white city on a light plinth under a warm studio key light. */
const LIGHT = {
  studio: { bg: new THREE.Color(PALETTE.background), hemi: 1.1, key: 2.4, moon: 0 },
  night: { bg: new THREE.Color(PALETTE.nightBackground), hemi: 0.08, key: 0.12, moon: 0.45 },
};

/** Eases background and lights toward the current mode every frame. */
function Lighting({ mode }: { mode: "studio" | "night" }) {
  const scene = useThree((s) => s.scene);
  const hemi = useRef<THREE.HemisphereLight>(null);
  const key = useRef<THREE.DirectionalLight>(null);
  const moon = useRef<THREE.DirectionalLight>(null);
  useFrame((_, dt) => {
    const t = LIGHT[mode];
    const k = 1 - Math.exp(-dt * 4);
    if (!(scene.background instanceof THREE.Color)) scene.background = LIGHT.studio.bg.clone();
    (scene.background as THREE.Color).lerp(t.bg, k);
    if (hemi.current) hemi.current.intensity += (t.hemi - hemi.current.intensity) * k;
    if (key.current) key.current.intensity += (t.key - key.current.intensity) * k;
    if (moon.current) moon.current.intensity += (t.moon - moon.current.intensity) * k;
  });
  return (
    <>
      <hemisphereLight ref={hemi} args={["#ffffff", "#d9d3c8", 1.1]} />
      <directionalLight
        ref={key}
        position={[-22, 34, 26]}
        intensity={2.4}
        color="#FFF4E5"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
        shadow-camera-left={-40}
        shadow-camera-right={40}
        shadow-camera-top={24}
        shadow-camera-bottom={-24}
        shadow-camera-near={1}
        shadow-camera-far={140}
      />
      <directionalLight ref={moon} position={[20, 18, -10]} intensity={0} color="#9DB4FF" />
    </>
  );
}

export default function SkylineScene({ year, login, mode, reducedMotion, onHover, onCanvas }: Props) {
  const { width, depth } = layoutCity(year);
  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ position: [0, 60, 40], fov: 30, near: 0.5, far: 600 }}
      gl={{ antialias: true, preserveDrawingBuffer: true }}
      style={{ position: "absolute", inset: 0 }}
      onCreated={({ gl }) => onCanvas?.(gl.domElement)}
    >
      <Lighting mode={mode} />
      <City year={year} login={login} night={mode === "night"} reducedMotion={reducedMotion} onHover={onHover} />
      <OrbitControls
        makeDefault
        enablePan={false}
        enableDamping
        minDistance={10}
        maxPolarAngle={Math.PI * 0.45}
      />
      <CameraRig width={width} depth={depth} reducedMotion={reducedMotion} />
    </Canvas>
  );
}
