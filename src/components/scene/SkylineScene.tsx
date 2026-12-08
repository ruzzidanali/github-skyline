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
import { VIEW_LIMITS, type View } from "@/lib/camera/explore";
import { Surroundings, useDensity } from "./Surroundings";
import { Traffic } from "./Traffic";
import type { Density } from "@/lib/city/generate";

type Props = {
  year: YearData;
  login: string;
  mode: "studio" | "night";
  /** Board keeps the camera on the board; Explore lets it roam the whole map. */
  view: View;
  reducedMotion: boolean;
  onHover: (day: Day | null) => void;
  onCanvas?: (canvas: HTMLCanvasElement) => void;
};

/** The white board in the middle of a coloured city, under a warm studio key light. */
const LIGHT = {
  studio: { bg: new THREE.Color(PALETTE.background), hemi: 1.1, key: 2.4, moon: 0 },
  night: { bg: new THREE.Color(PALETTE.nightBackground), hemi: 0.08, key: 0.12, moon: 0.45 },
};

/** How far past the camera's focus the fog starts and where it fully hides the city. */
const FOG = { full: { near: 30, far: 120 }, lite: { near: 20, far: 80 }, explore: { near: 70, far: 260 } };
/** The key light's offset from what the camera looks at, so shadows follow you around the map. */
const KEY_OFFSET = new THREE.Vector3(-22, 34, 26);
const ORIGIN = new THREE.Vector3();

/** Eases background, fog and lights toward the current mode every frame. */
function Lighting({ mode, density, view }: { mode: "studio" | "night"; density: Density; view: View }) {
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const controls = useThree((s) => s.controls) as unknown as { target: THREE.Vector3 } | null;
  const hemi = useRef<THREE.HemisphereLight>(null);
  const key = useRef<THREE.DirectionalLight>(null);
  const moon = useRef<THREE.DirectionalLight>(null);
  useFrame((_, dt) => {
    const t = LIGHT[mode];
    const k = 1 - Math.exp(-dt * 4);
    if (!(scene.background instanceof THREE.Color)) scene.background = LIGHT.studio.bg.clone();
    (scene.background as THREE.Color).lerp(t.bg, k);
    // Fog follows the camera's distance, so the city's edge fades out at any zoom.
    if (!(scene.fog instanceof THREE.Fog)) scene.fog = new THREE.Fog(LIGHT.studio.bg.clone(), 100, 200);
    const fog = scene.fog as THREE.Fog;
    fog.color.copy(scene.background as THREE.Color);
    // Measured to what the camera looks at, so it also works while roaming.
    const target = controls?.target ?? ORIGIN;
    const d = camera.position.distanceTo(target);
    const f = view === "explore" ? FOG.explore : FOG[density];
    fog.near = d + f.near;
    fog.far = d + f.far;
    if (key.current) {
      key.current.position.copy(target).add(KEY_OFFSET);
      key.current.target.position.copy(target);
      key.current.target.updateMatrixWorld();
    }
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
        shadow-mapSize={density === "full" ? [4096, 4096] : [2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
        shadow-camera-left={-60}
        shadow-camera-right={60}
        shadow-camera-top={36}
        shadow-camera-bottom={-36}
        shadow-camera-near={1}
        shadow-camera-far={140}
      />
      <directionalLight ref={moon} position={[20, 18, -10]} intensity={0} color="#9DB4FF" />
    </>
  );
}

export default function SkylineScene({ year, login, mode, view, reducedMotion, onHover, onCanvas }: Props) {
  const { width, depth } = layoutCity(year);
  const density = useDensity();
  const night = mode === "night";
  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ position: [0, 60, 40], fov: 30, near: 0.5, far: 1200 }}
      gl={{ antialias: true, preserveDrawingBuffer: true }}
      style={{ position: "absolute", inset: 0 }}
      onCreated={({ gl }) => onCanvas?.(gl.domElement)}
    >
      <Lighting mode={mode} density={density} view={view} />
      <City year={year} login={login} night={night} reducedMotion={reducedMotion} onHover={onHover} />
      <Surroundings density={density} night={night} reducedMotion={reducedMotion} />
      <Traffic density={density} night={night} reducedMotion={reducedMotion} />
      <OrbitControls
        makeDefault
        enablePan={VIEW_LIMITS[view].pan}
        screenSpacePanning={false}
        zoomToCursor={view === "explore"}
        enableDamping
        minDistance={VIEW_LIMITS[view].minDistance}
        maxPolarAngle={VIEW_LIMITS[view].maxPolar}
      />
      <CameraRig width={width} depth={depth} view={view} reducedMotion={reducedMotion} />
    </Canvas>
  );
}
