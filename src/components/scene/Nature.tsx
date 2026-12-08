"use client";

import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { hill } from "@/lib/city/landmarks";
import { roundedRect } from "@/lib/city/mesh";
import type { CityPlan, Hill, Rect } from "@/lib/city/generate";
import { toGeometry } from "./Landmarks";
import type { GlowUniforms } from "./cityNight";

const noRaycast = () => null;
/** Lot surface height above the city floor (pavement kerb). */
const LOT = 0.084;

type Props = { nature: CityPlan["nature"]; uniforms: GlowUniforms; reducedMotion: boolean; y: number };

/** Hills, lakes, the waterfall and KLCC Park's fountain. */
export function Nature({ nature, uniforms, reducedMotion, y }: Props) {
  const time = useRef({ value: 0 });
  useFrame((_, dt) => {
    if (!reducedMotion) time.current.value += dt;
  });

  const hillMat = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }), []);
  const hills = useMemo(() => nature.hills.map((h) => ({ h, geometry: toGeometry(hill(h.r, h.h)) })), [nature.hills]);
  const fallHill = useMemo(() => nature.hills.reduce<Hill | null>((best, h) => (!best || h.h > best.h ? h : best), null), [nature.hills]);

  return (
    <group position-y={y}>
      {hills.map(({ h, geometry }) => (
        <mesh key={`${h.x},${h.z}`} geometry={geometry} material={hillMat} position={[h.x, LOT - 0.02, h.z]} castShadow receiveShadow raycast={noRaycast} />
      ))}
      {nature.lakes.map((l) => (
        <Lake key={`${l.x},${l.z}`} lake={l} time={time.current} uniforms={uniforms} />
      ))}
      {fallHill && nature.waterfall.width > 0 && <Waterfall hill={fallHill} width={nature.waterfall.width} time={time.current} />}
      {nature.fountains.map((f) => (
        <Fountain key={`${f.x},${f.z}`} x={f.x} z={f.z} time={time.current} />
      ))}
    </group>
  );
}

function shapeFrom(pts: [number, number][]) {
  // Our rings turn from +x toward +z; a Shape lies in x/y, so map z → -y and lay it flat.
  return new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)));
}

function Lake({ lake, time, uniforms }: { lake: Rect; time: { value: number }; uniforms: GlowUniforms }) {
  const { bank, water } = useMemo(() => {
    const r = Math.min(lake.w, lake.d) / 2 - 0.05;
    const bank = new THREE.ShapeGeometry(shapeFrom(roundedRect(lake.w + 0.5, lake.d + 0.5, r + 0.25, 6)), 1);
    const water = new THREE.ShapeGeometry(shapeFrom(roundedRect(lake.w, lake.d, r, 6)), 1);
    for (const g of [bank, water]) g.rotateX(-Math.PI / 2);
    return { bank, water };
  }, [lake]);
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uTime: time, uNight: uniforms.uNight },
        vertexShader: `varying vec3 vPos; void main(){ vPos = (modelMatrix * vec4(position,1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vPos,1.0); }`,
        fragmentShader: `uniform float uTime; uniform float uNight; varying vec3 vPos;
          void main(){
            float w = sin(vPos.x*3.1 + uTime*1.3) * sin(vPos.z*2.7 - uTime*1.1) + sin((vPos.x+vPos.z)*5.0 + uTime*2.0)*0.5;
            vec3 day = mix(vec3(0.24,0.56,0.69), vec3(0.55,0.80,0.90), smoothstep(0.6, 1.2, w));
            vec3 night = mix(vec3(0.05,0.09,0.14), vec3(0.45,0.38,0.22), smoothstep(0.9, 1.3, w));
            gl_FragColor = vec4(mix(day, night, uNight), 1.0);
            #include <colorspace_fragment>
          }`,
      }),
    [time, uniforms],
  );
  return (
    <group position={[lake.x, 0, lake.z]}>
      <mesh geometry={bank} position-y={LOT + 0.035} receiveShadow raycast={noRaycast}>
        <meshStandardMaterial color="#D9C9A3" roughness={1} />
      </mesh>
      <mesh geometry={water} material={material} position-y={LOT + 0.042} raycast={noRaycast} />
    </group>
  );
}

/** A ribbon of falling water down the front of the hill, with mist where it lands. */
function Waterfall({ hill: h, width, time }: { hill: Hill; width: number; time: { value: number } }) {
  const geometry = useMemo(() => {
    // Follow the hill's front surface (the same profile as `hill`) from near the top to the ground.
    const pos: number[] = [];
    const uv: number[] = [];
    const steps = 12;
    for (let i = 0; i <= steps; i++) {
      const t = 0.78 * (1 - i / steps);
      const rr = h.r * Math.cos((t * Math.PI) / 2) ** 0.8 + 0.06;
      const yy = h.h * Math.sin((t * Math.PI) / 2) + 0.01;
      for (const side of [-1, 1]) {
        const narrow = 0.6 + 0.4 * (i / steps); // widens as it falls
        pos.push((side * width * narrow) / 2, yy, rr);
        uv.push(side < 0 ? 0 : 1, i / steps);
      }
    }
    const idx: number[] = [];
    for (let i = 0; i < steps; i++) {
      const a = i * 2;
      idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    return g;
  }, [h, width]);
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        side: THREE.DoubleSide,
        depthWrite: false,
        uniforms: { uTime: time },
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: `uniform float uTime; varying vec2 vUv;
          void main(){
            float streak = fract(vUv.y*5.0 - uTime*1.6 + sin(vUv.x*19.0)*0.25);
            float foam = smoothstep(0.55, 1.0, streak);
            vec3 c = mix(vec3(0.45,0.75,0.9), vec3(0.97,0.99,1.0), foam*0.85 + vUv.y*0.25);
            float edge = smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x);
            gl_FragColor = vec4(c, 0.88 * edge);
            #include <colorspace_fragment>
          }`,
      }),
    [time],
  );
  const mist = useRef<THREE.Group>(null);
  useFrame(() => {
    mist.current?.children.forEach((c, i) => {
      const s = 0.22 + 0.06 * Math.sin(time.value * 2.2 + i * 1.7);
      c.scale.setScalar(s);
    });
  });
  return (
    <group position={[h.x, LOT, h.z]}>
      <mesh geometry={geometry} material={material} raycast={noRaycast} />
      <group ref={mist} position={[0, 0.08, h.r + 0.25]}>
        {[-0.35, 0, 0.35, -0.15, 0.2].map((x, i) => (
          <mesh key={i} position={[x, (i % 2) * 0.08, (i % 3) * 0.12]} raycast={noRaycast}>
            <sphereGeometry args={[1, 10, 8]} />
            <meshStandardMaterial color="#ffffff" transparent opacity={0.55} roughness={1} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

/** KLCC Park's fountain: a central jet that rises and falls, and a ring of small jets. */
function Fountain({ x, z, time }: { x: number; z: number; time: { value: number } }) {
  const jet = useRef<THREE.Mesh>(null);
  const ring = useRef<THREE.Group>(null);
  useFrame(() => {
    const t = time.value;
    if (jet.current) jet.current.scale.y = 0.8 + 0.35 * Math.sin(t * 1.4);
    ring.current?.children.forEach((c, i) => (c.scale.y = 0.6 + 0.4 * Math.sin(t * 2.4 + i)));
  });
  return (
    <group position={[x, LOT + 0.042, z]}>
      <mesh ref={jet} position-y={0.5} raycast={noRaycast}>
        <cylinderGeometry args={[0.02, 0.09, 1.1, 8, 1, true]} />
        <meshStandardMaterial color="#EAF6FF" transparent opacity={0.8} roughness={0.2} />
      </mesh>
      <group ref={ring}>
        {Array.from({ length: 8 }, (_, i) => {
          const a = (i / 8) * Math.PI * 2;
          return (
            <mesh key={i} position={[Math.cos(a) * 0.55, 0.2, Math.sin(a) * 0.55]} raycast={noRaycast}>
              <cylinderGeometry args={[0.01, 0.04, 0.4, 6, 1, true]} />
              <meshStandardMaterial color="#EAF6FF" transparent opacity={0.75} />
            </mesh>
          );
        })}
      </group>
    </group>
  );
}
