"use client";

import { Canvas } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { PALETTE } from "@/config";
import { layoutCity } from "@/lib/skyline/layout";
import type { Day, YearData } from "@/lib/skyline/types";
import { City } from "./City";
import { CameraRig } from "./CameraRig";

type Props = {
  year: YearData;
  login: string;
  reducedMotion: boolean;
  onHover: (day: Day | null) => void;
};

/** The architect's model: white city on a light plinth under a warm studio key light. */
export default function SkylineScene({ year, login, reducedMotion, onHover }: Props) {
  const { width, depth } = layoutCity(year);
  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ position: [0, 60, 40], fov: 30, near: 0.5, far: 600 }}
      gl={{ antialias: true, preserveDrawingBuffer: true }}
      style={{ position: "absolute", inset: 0 }}
    >
      <color attach="background" args={[PALETTE.background]} />
      <hemisphereLight args={["#ffffff", "#d9d3c8", 1.1]} />
      <directionalLight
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
      <City year={year} login={login} reducedMotion={reducedMotion} onHover={onHover} />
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
