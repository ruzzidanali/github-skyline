"use client";

import { Suspense, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { CITY_PALETTE } from "@/config";
import type { Density } from "@/lib/city/generate";
import { KIT_SCALE } from "@/lib/city/generate";
import { airliner, controlTower, kliaTerminal, satelliteTerminal } from "@/lib/city/airport";
import { grandstand, pitBuilding } from "@/lib/city/circuit";
import { planOutskirts, RACE_CARS, RACE_SPEED, type Outskirts as Plan } from "@/lib/city/outskirts";
import { flightPath, flightPose, trackPose, type PathData } from "@/lib/city/paths";
import type { KitName } from "@/lib/city/kit";
import type { GlowUniforms } from "./cityNight";
import { KitBoundary, useKit } from "./Kit";
import { toGeometry, useCodeMaterial } from "./Landmarks";
import { Instances, unitBox, Y, type Item } from "./instances";

const noRaycast = () => null;
/** Top of the runway, taxiway and track surfaces above the city floor. */
const PAVED = 0.024;

type Props = { density: Density; uniforms: GlowUniforms; reducedMotion: boolean };

/** KLIA, the Sepang circuit and the highway that links them to the city. */
export function Outskirts({ density, uniforms, reducedMotion }: Props) {
  const plan = useMemo(() => planOutskirts(density), [density]);
  const clock = useRef({ t: 0 });
  useFrame((_, dt) => {
    if (!reducedMotion) clock.current.t += Math.min(dt, 0.1);
  });

  const box = useMemo(unitBox, []);
  const flat = useMemo(() => new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.95 }), []);
  const ground = useMemo(() => {
    const r = (x: number, z: number, w: number, d: number, y: number, h: number, color: string): Item => ({ x, z, w, d, y, h, color });
    const k = plan.klia;
    const items: Item[] = [
      // Countryside beyond the city.
      r(0, -135, 260, 90, 0, Y.ground, "#BFC9A8"),
      ...plan.fields.map((f) => r(f.x, f.z, f.w, f.d, Y.ground, 0.01, "#9CC77F")),
      ...plan.roads.map((f) => r(f.x, f.z, f.w, f.d, Y.road, 0.02, CITY_PALETTE.road)),
      ...plan.markings.map((f) => r(f.x, f.z, f.w, f.d, Y.marking, 0.004, CITY_PALETTE.marking)),
      // KLIA.
      r(k.apron.x, k.apron.z, k.apron.w, k.apron.d, Y.road, 0.02, "#A3A8AE"),
      r(k.runway.x, k.runway.z, k.runway.w, k.runway.d, Y.road, 0.02, "#3E4349"),
      r(k.taxiway.x, k.taxiway.z, k.taxiway.w, k.taxiway.d, Y.road, 0.02, "#5A5F66"),
      ...k.links.map((f) => r(f.x, f.z, f.w, f.d, Y.road, 0.02, "#5A5F66")),
      // Runway centreline dashes, threshold stripes and the taxiway's yellow line.
      ...Array.from({ length: Math.floor(k.runway.w / 3) }, (_, i) => r(k.runway.x - k.runway.w / 2 + 2 + i * 3, k.runway.z, 1.4, 0.1, Y.marking, 0.004, "#F4F1E8")),
      ...[-1, 1].flatMap((end) =>
        Array.from({ length: 6 }, (_, i) => r(k.runway.x + end * (k.runway.w / 2 - 1.2), k.runway.z - 1.0 + i * 0.4, 1.6, 0.18, Y.marking, 0.004, "#F4F1E8")),
      ),
      r(k.taxiway.x, k.taxiway.z, k.taxiway.w, 0.06, Y.marking, 0.004, "#F3C443"),
    ];
    return items;
  }, [plan]);

  return (
    <group>
      <Instances items={ground} geometry={box} material={flat} />
      <Klia plan={plan} uniforms={uniforms} clock={clock.current} />
      <Sepang plan={plan} uniforms={uniforms} />
      <KitBoundary>
        <Suspense fallback={null}>
          <RaceCars line={plan.sepang.line} clock={clock.current} />
        </Suspense>
      </KitBoundary>
    </group>
  );
}

function Klia({ plan, uniforms, clock }: { plan: Plan; uniforms: GlowUniforms; clock: { t: number } }) {
  const k = plan.klia;
  const material = useCodeMaterial(uniforms, 0.12, 0.7, 0.05);
  const planeMat = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.15, side: THREE.DoubleSide }), []);
  const geo = useMemo(
    () => ({
      terminal: toGeometry(kliaTerminal(k.terminal.w, k.terminal.d)),
      satellite: toGeometry(satelliteTerminal()),
      tower: toGeometry(controlTower()),
      plane: toGeometry(airliner()),
    }),
    [k.terminal.w, k.terminal.d],
  );

  // Parked planes at the satellite's gates.
  const parked = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  useFrame(() => {
    const m = parked.current;
    if (!m || m.userData.placed) return;
    k.gates.forEach((g, i) => {
      dummy.position.set(g.x, PAVED, g.z);
      dummy.rotation.set(0, g.rotY, 0);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
    m.userData.placed = true;
  });

  // Runway edge lights glow at night.
  const lights = useMemo(() => new THREE.MeshStandardMaterial({ color: "#fff4d6", emissive: "#FFD58A", emissiveIntensity: 0 }), []);
  useFrame(() => {
    lights.emissiveIntensity = uniforms.uNight.value * 3;
  });
  const lightItems = useMemo<Item[]>(() => k.runwayLights.map((l) => ({ x: l.x, z: l.z, y: PAVED, w: 0.12, h: 0.06, d: 0.12, color: "#ffffff" })), [k.runwayLights]);
  const box = useMemo(unitBox, []);
  // Aerotrain: an elevated beam on posts between the terminals.
  const trainItems = useMemo<Item[]>(() => {
    const t = k.train;
    const posts = [-1, -0.33, 0.33, 1].map((f) => ({ x: t.x, z: t.z + (f * t.d) / 2, y: Y.road, w: 0.18, h: 0.55, d: 0.18, color: "#C9CFD7" }));
    return [...posts, { x: t.x, z: t.z, y: 0.55, w: t.w, h: 0.12, d: t.d + 1.4, color: "#E8E4DC" }];
  }, [k.train]);

  return (
    <group>
      <mesh geometry={geo.terminal} material={material} position={[k.terminal.x, PAVED, k.terminal.z]} castShadow receiveShadow raycast={noRaycast} />
      <mesh geometry={geo.satellite} material={material} position={[k.satellite.x, PAVED, k.satellite.z]} castShadow receiveShadow raycast={noRaycast} />
      <mesh geometry={geo.tower} material={material} position={[k.tower.x, PAVED, k.tower.z]} castShadow raycast={noRaycast} />
      <instancedMesh ref={parked} args={[geo.plane, planeMat, k.gates.length]} castShadow raycast={noRaycast} />
      <Instances items={lightItems} geometry={box} material={lights} receive={false} />
      <Instances items={trainItems} geometry={box} material={material} />
      <Flights geometry={geo.plane} material={planeMat} clock={clock} uniforms={uniforms} />
    </group>
  );
}

/** Two airliners on the same loop, half a cycle apart, with blinking strobes at night. */
function Flights({ geometry, material, clock, uniforms }: { geometry: THREE.BufferGeometry; material: THREE.Material; clock: { t: number }; uniforms: GlowUniforms }) {
  const path = useMemo(flightPath, []);
  const planes = [useRef<THREE.Group>(null), useRef<THREE.Group>(null)];
  const navMats = useMemo(
    () => ({
      red: new THREE.MeshBasicMaterial({ color: "#FF3B30" }),
      green: new THREE.MeshBasicMaterial({ color: "#34C759" }),
      strobe: new THREE.MeshBasicMaterial({ color: "#FFFFFF", transparent: true }),
    }),
    [],
  );
  useFrame(() => {
    planes.forEach((ref, i) => {
      const g = ref.current;
      if (!g) return;
      const p = flightPose(path, clock.t + (i * path.total) / 2);
      g.position.set(p.x, PAVED + p.y, p.z);
      g.rotation.set(-p.pitch, p.yaw, p.roll, "YXZ");
    });
    // Strobes flash; nav lights stay on, and show best at night.
    navMats.strobe.opacity = (clock.t * 1.3) % 1 < 0.12 ? 1 : 0.05;
    const k = 0.35 + 0.65 * uniforms.uNight.value;
    navMats.red.color.setRGB(k, 0.23 * k, 0.19 * k);
    navMats.green.color.setRGB(0.2 * k, 0.78 * k, 0.35 * k);
  });
  return (
    <>
      {planes.map((ref, i) => (
        <group key={i} ref={ref}>
          <mesh geometry={geometry} material={material} castShadow raycast={noRaycast} />
          <mesh position={[-1.15, 0.2, -0.28]} material={navMats.red} raycast={noRaycast}>
            <sphereGeometry args={[0.05, 6, 6]} />
          </mesh>
          <mesh position={[1.15, 0.2, -0.28]} material={navMats.green} raycast={noRaycast}>
            <sphereGeometry args={[0.05, 6, 6]} />
          </mesh>
          <mesh position={[0, 0.98, -1.2]} material={navMats.strobe} raycast={noRaycast}>
            <sphereGeometry args={[0.06, 6, 6]} />
          </mesh>
        </group>
      ))}
    </>
  );
}

/** The track surface: a ribbon around the racing line, with red-and-white kerbs on tight corners. */
function trackGeometry(line: PathData, width: number) {
  const { pts } = line;
  const n = pts.length;
  const pos: number[] = [];
  const col: number[] = [];
  const asphalt = new THREE.Color("#4A4F56");
  const red = new THREE.Color("#D93A34");
  const white = new THREE.Color("#F4F1E8");
  const tangent = (i: number) => {
    const a = pts[(i - 1 + n) % n];
    const b = pts[(i + 1) % n];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
  };
  const quad = (p: number[][], c: THREE.Color, y: number) => {
    for (const k of [0, 1, 2, 0, 2, 3]) {
      pos.push(p[k][0], y, p[k][1]);
      col.push(c.r, c.g, c.b);
    }
  };
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const [tx, tz] = tangent(i);
    const [ux, uz] = tangent(j);
    // Left of travel is (tz, -tx).
    const L = (p: number[], t: number[], d: number) => [p[0] + t[1] * d, p[1] - t[0] * d];
    const pi = pts[i];
    const pj = pts[j];
    quad([L(pi, [tx, tz], width / 2), L(pi, [tx, tz], -width / 2), L(pj, [ux, uz], -width / 2), L(pj, [ux, uz], width / 2)], asphalt, 0);
    // Kerbs on the outside of tight corners.
    const turn = tx * uz - tz * ux; // >0 turning one way, <0 the other
    if (Math.abs(turn) > 0.06) {
      const side = turn > 0 ? 1 : -1;
      const o = width / 2;
      quad([L(pi, [tx, tz], side * o), L(pi, [tx, tz], side * (o + 0.25)), L(pj, [ux, uz], side * (o + 0.25)), L(pj, [ux, uz], side * o)], i % 2 ? red : white, 0.002);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  const normals = new Float32Array(pos.length);
  for (let i = 1; i < normals.length; i += 3) normals[i] = 1;
  g.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
  g.computeBoundingSphere();
  return g;
}

function Sepang({ plan, uniforms }: { plan: Plan; uniforms: GlowUniforms }) {
  const s = plan.sepang;
  const material = useCodeMaterial(uniforms, 0.15, 0.75, 0.05);
  const trackMat = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }), []);
  const geo = useMemo(
    () => ({ track: trackGeometry(s.line, s.width), stand: toGeometry(grandstand(s.grandstand.w, s.grandstand.d)), pits: toGeometry(pitBuilding(s.pits.w)) }),
    [s],
  );
  return (
    <group>
      <mesh geometry={geo.track} material={trackMat} position-y={Y.road + 0.012} receiveShadow raycast={noRaycast} />
      <mesh geometry={geo.stand} material={material} position={[s.grandstand.x, Y.ground, s.grandstand.z]} castShadow receiveShadow raycast={noRaycast} />
      <mesh geometry={geo.pits} material={material} position={[s.pits.x, Y.ground, s.pits.z]} castShadow receiveShadow raycast={noRaycast} />
    </group>
  );
}

/** The Car Kit's F1 cars lapping Sepang, evenly spaced. */
function RaceCars({ line, clock }: { line: PathData; clock: { t: number } }) {
  const kit = useKit("cars", null);
  const refs = useRef<Record<string, THREE.InstancedMesh | null>>({});
  const models = useMemo(() => [...new Set(RACE_CARS.map((c) => c.model))] as KitName[], []);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  useFrame(() => {
    const counts: Record<string, number> = {};
    for (const c of RACE_CARS) {
      const m = refs.current[c.model];
      if (!m) continue;
      const i = (counts[c.model] = (counts[c.model] ?? -1) + 1);
      const p = trackPose(line, c.offset * line.total + RACE_SPEED * clock.t);
      dummy.position.set(p.x, PAVED + 0.01, p.z);
      dummy.rotation.set(0, p.rotY, 0);
      dummy.scale.setScalar(KIT_SCALE.car * 1.05);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
    }
    for (const m of Object.values(refs.current)) if (m) m.instanceMatrix.needsUpdate = true;
  });
  return (
    <>
      {models.map((model) => {
        const geometry = kit.geometries.get(model);
        if (!geometry) return null;
        const count = RACE_CARS.filter((c) => c.model === model).length;
        return (
          <instancedMesh
            key={model}
            ref={(m) => {
              refs.current[model] = m;
            }}
            args={[geometry, kit.material, count]}
            castShadow
            frustumCulled={false}
            raycast={noRaycast}
          />
        );
      })}
    </>
  );
}
