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
import { isNight, klDay, rainTarget, sunAt, type Weather as WeatherSetting } from "@/lib/env/klTime";
import { env } from "@/lib/env/store";
import { Weather } from "./Weather";

type Props = {
  year: YearData;
  login: string;
  /** Studio and Night are fixed; Live follows the real time of day in Kuala Lumpur. */
  mode: "studio" | "night" | "live";
  /** Hours since midnight in KL (used by Live). */
  hours: number;
  weather: WeatherSetting;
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

const GOLD = new THREE.Color("#F2B98C");
const GOLD_KEY = new THREE.Color("#FFB57A");
const DAY_KEY = new THREE.Color("#FFF4E5");
const STORM_DAY = new THREE.Color("#9AA3AB");
const STORM_NIGHT = new THREE.Color("#0E1114");
const FLASH = new THREE.Color("#E9EEF7");

/** What the lights should head toward this frame. */
function lightTarget(mode: Props["mode"], hours: number) {
  if (mode !== "live") {
    const t = LIGHT[mode];
    return { bg: t.bg.clone(), hemi: t.hemi, key: t.key, moon: t.moon, keyColor: DAY_KEY.clone(), dir: KEY_OFFSET.clone().normalize(), night: mode === "night" ? 1 : 0 };
  }
  const sun = sunAt(hours);
  const day = THREE.MathUtils.smoothstep(sun.elevation, -0.08, 0.15);
  const bg = LIGHT.night.bg.clone().lerp(LIGHT.studio.bg, day).lerp(GOLD, sun.golden * 0.55 * Math.max(day, 0.4));
  return {
    bg,
    hemi: THREE.MathUtils.lerp(LIGHT.night.hemi, LIGHT.studio.hemi, day),
    key: LIGHT.studio.key * day * (0.45 + 0.55 * Math.max(0, sun.elevation)),
    moon: LIGHT.night.moon * (1 - day),
    keyColor: DAY_KEY.clone().lerp(GOLD_KEY, sun.golden),
    dir: new THREE.Vector3(...sun.dir),
    night: 1 - day,
  };
}

/** Eases background, fog and lights toward the current mode, time of day and weather every frame. */
function Lighting({ mode, hours, density, view }: { mode: Props["mode"]; hours: number; density: Density; view: View }) {
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const controls = useThree((s) => s.controls) as unknown as { target: THREE.Vector3 } | null;
  const hemi = useRef<THREE.HemisphereLight>(null);
  const key = useRef<THREE.DirectionalLight>(null);
  const moon = useRef<THREE.DirectionalLight>(null);
  const dir = useRef(KEY_OFFSET.clone().normalize());
  useFrame((_, dt) => {
    const t = lightTarget(mode, hours);
    const rain = env.rain;
    // Storm clouds: a greyer sky, weaker sun; lightning flashes on top.
    t.bg.lerp(t.night > 0.5 ? STORM_NIGHT : STORM_DAY, rain * 0.7);
    t.key *= 1 - 0.65 * rain;
    t.hemi *= 1 - 0.3 * rain;
    const k = 1 - Math.exp(-dt * 4);
    if (!(scene.background instanceof THREE.Color)) scene.background = LIGHT.studio.bg.clone();
    const bg = scene.background as THREE.Color;
    bg.lerp(t.bg, k);
    // Fog follows the camera's distance, so the city's edge fades out at any zoom.
    if (!(scene.fog instanceof THREE.Fog)) scene.fog = new THREE.Fog(LIGHT.studio.bg.clone(), 100, 200);
    const fog = scene.fog as THREE.Fog;
    fog.color.copy(bg);
    if (env.flash > 0) bg.lerp(FLASH, env.flash * 0.35);
    // Measured to what the camera looks at, so it also works while roaming.
    const target = controls?.target ?? ORIGIN;
    const d = camera.position.distanceTo(target);
    const f = view === "explore" ? FOG.explore : FOG[density];
    fog.near = d + f.near * (1 - 0.5 * rain);
    fog.far = d + f.far * (1 - 0.45 * rain);
    dir.current.lerp(t.dir, k).normalize();
    if (key.current) {
      key.current.position.copy(target).addScaledVector(dir.current, KEY_OFFSET.length());
      key.current.target.position.copy(target);
      key.current.target.updateMatrixWorld();
      key.current.intensity += (t.key - key.current.intensity) * k;
      key.current.color.lerp(t.keyColor, k);
    }
    if (hemi.current) hemi.current.intensity += (t.hemi + env.flash * 2.5 - hemi.current.intensity) * Math.max(k, env.flash > 0 ? 0.6 : 0);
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

export default function SkylineScene({ year, login, mode, hours, weather, view, reducedMotion, onHover, onCanvas }: Props) {
  const { width, depth } = layoutCity(year);
  const density = useDensity();
  const night = mode === "night" || (mode === "live" && isNight(hours));
  const rain = rainTarget(weather, mode === "live", klDay(new Date()), hours);
  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ position: [0, 60, 40], fov: 30, near: 0.5, far: 1200 }}
      gl={{ antialias: true, preserveDrawingBuffer: true }}
      style={{ position: "absolute", inset: 0 }}
      onCreated={({ gl }) => onCanvas?.(gl.domElement)}
    >
      <Lighting mode={mode} hours={hours} density={density} view={view} />
      <Weather rainTarget={rain} night={night} reducedMotion={reducedMotion} density={density} />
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
