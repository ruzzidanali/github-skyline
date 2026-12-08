"use client";

import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import type { Density } from "@/lib/city/generate";
import type { PathData } from "@/lib/city/paths";
import { trackPose } from "@/lib/city/paths";
import { carOnTrack, DECK_WIDTH, DECK_Y, linesFor, nearestS, pillars, timetable, trackFor, TRACK_OFFSET, trainS, viaduct, type Line } from "@/lib/city/rail";
import { stairTower, station, trainCar } from "@/lib/city/vehicles";
import type { GlowUniforms } from "./cityNight";
import { Instances, unitBox, Y, type Item } from "./instances";
import { toGeometry, useCodeMaterial } from "./Landmarks";

const noRaycast = () => null;
const DECK = 0.18;

type Props = { density: Density; uniforms: GlowUniforms; reducedMotion: boolean };

/** The elevated LRT and MRT: viaducts, pillars, stations and the trains running on them. */
export function Transit({ density, uniforms, reducedMotion }: Props) {
  const lines = useMemo(() => linesFor(density), [density]);
  const clock = useRef({ t: 0 });
  useFrame((_, dt) => {
    if (!reducedMotion) clock.current.t += Math.min(dt, 0.1);
  });
  const material = useCodeMaterial(uniforms, 0, 0.6, 0.1);
  return (
    <group>
      {lines.map((line) => (
        <RailLine key={line.name} line={line} density={density} material={material} uniforms={uniforms} clock={clock.current} />
      ))}
    </group>
  );
}

/** A flat band along a closed path, `width` wide, from y0 to y1, as one box-like strip. */
function bandGeometry(path: PathData, width: number, y0: number, y1: number, offset = 0) {
  const { pts } = path;
  const n = pts.length;
  const pos: number[] = [];
  const nor: number[] = [];
  const side = (i: number, d: number): [number, number] => {
    const a = pts[(i - 1 + n) % n];
    const b = pts[(i + 1) % n];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const tx = (b[0] - a[0]) / l;
    const tz = (b[1] - a[1]) / l;
    // Left of travel is (tz, -tx).
    return [pts[i][0] + tz * (offset + d), pts[i][1] - tx * (offset + d)];
  };
  const quad = (a: number[], b: number[], c: number[], d: number[]) => {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    let nx = -(u[1] * v[2] - u[2] * v[1]);
    let ny = -(u[2] * v[0] - u[0] * v[2]);
    let nz = -(u[0] * v[1] - u[1] * v[0]);
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l;
    ny /= l;
    nz /= l;
    // Callers list corners turning the other way round, so walk them in reverse to face outward.
    for (const p of [a, d, c, a, c, b]) {
      pos.push(p[0], p[1], p[2]);
      nor.push(nx, ny, nz);
    }
  };
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const [lx0, lz0] = side(i, width / 2);
    const [rx0, rz0] = side(i, -width / 2);
    const [lx1, lz1] = side(j, width / 2);
    const [rx1, rz1] = side(j, -width / 2);
    quad([lx0, y1, lz0], [lx1, y1, lz1], [rx1, y1, rz1], [rx0, y1, rz0]); // top
    quad([lx0, y0, lz0], [rx0, y0, rz0], [rx1, y0, rz1], [lx1, y0, lz1]); // underside
    quad([lx0, y0, lz0], [lx1, y0, lz1], [lx1, y1, lz1], [lx0, y1, lz0]); // left face
    quad([rx0, y0, rz0], [rx0, y1, rz0], [rx1, y1, rz1], [rx1, y0, rz1]); // right face
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.computeBoundingSphere();
  return g;
}

function RailLine({ line, density, material, uniforms, clock }: { line: Line; density: Density; material: THREE.Material; uniforms: GlowUniforms; clock: { t: number } }) {
  const path = useMemo(() => viaduct(line), [line]);
  const geo = useMemo(
    () => ({
      deck: bandGeometry(path, DECK_WIDTH, DECK_Y - DECK, DECK_Y),
      parapets: [1, -1].map((s) => bandGeometry(path, 0.06, DECK_Y, DECK_Y + 0.12, s * (DECK_WIDTH / 2 - 0.03))),
      beds: [1, -1].map((s) => bandGeometry(path, 0.22, DECK_Y, DECK_Y + 0.025, s * TRACK_OFFSET)),
      station: toGeometry(station(5)),
      stairs: toGeometry(stairTower(DECK_Y)),
      front: toGeometry(trainCar(line.carLength, line.stripe, true)),
      middle: toGeometry(trainCar(line.carLength, line.stripe, false)),
    }),
    [path, line],
  );
  const concrete = useMemo(() => new THREE.MeshStandardMaterial({ color: "#D9D4CA", roughness: 0.9 }), []);
  const bed = useMemo(() => new THREE.MeshStandardMaterial({ color: "#6B6F75", roughness: 1 }), []);
  const box = useMemo(unitBox, []);

  // Pillars, and a row of soft lights along the parapet for the night.
  const pillarItems = useMemo<Item[]>(
    () => pillars(line, density).map(([x, z]) => ({ x, z, y: Y.road, w: 0.32, h: DECK_Y - DECK - Y.road, d: 0.32, color: "#CFC9BD" })),
    [line, density],
  );
  const lightItems = useMemo<Item[]>(() => {
    const out: Item[] = [];
    for (let s = 0; s < path.total; s += 3) {
      const p = trackPose(path, s);
      for (const side of [1, -1]) {
        const cx = Math.cos(p.rotY);
        const sx = Math.sin(p.rotY);
        // Left of a heading that maps +z to (sin, cos) is (cos, -sin).
        out.push({ x: p.x + cx * side * (DECK_WIDTH / 2 - 0.03), z: p.z - sx * side * (DECK_WIDTH / 2 - 0.03), y: DECK_Y + 0.12, w: 0.07, h: 0.04, d: 0.07, color: "#ffffff" });
      }
    }
    return out;
  }, [path]);
  const glow = useMemo(() => new THREE.MeshStandardMaterial({ color: "#fff4d6", emissive: "#FFD58A", emissiveIntensity: 0 }), []);
  useFrame(() => {
    glow.emissiveIntensity = uniforms.uNight.value * 1.6;
  });

  // Stations sit on the line, turned along it, with a stair tower on the outer pavement.
  const stations = useMemo(
    () =>
      line.stations.map((st) => {
        const p = trackPose(path, nearestS(path, st));
        const out = Math.abs(Math.abs(st[1]) - line.hz) < 0.01 ? [0, Math.sign(st[1])] : [Math.sign(st[0]), 0];
        return { ...p, sx: p.x + out[0] * 1.85, sz: p.z + out[1] * 1.85 };
      }),
    [line, path],
  );

  return (
    <group>
      <mesh geometry={geo.deck} material={concrete} castShadow receiveShadow raycast={noRaycast} />
      {geo.parapets.map((g, i) => (
        <mesh key={`p${i}`} geometry={g} material={concrete} raycast={noRaycast} />
      ))}
      {geo.beds.map((g, i) => (
        <mesh key={`b${i}`} geometry={g} material={bed} raycast={noRaycast} />
      ))}
      <Instances items={pillarItems} geometry={box} material={concrete} />
      <Instances items={lightItems} geometry={box} material={glow} receive={false} />
      {stations.map((s, i) => (
        <group key={i}>
          <mesh geometry={geo.station} material={material} position={[s.x, DECK_Y, s.z]} rotation-y={s.rotY} castShadow receiveShadow raycast={noRaycast} />
          <mesh geometry={geo.stairs} material={material} position={[s.sx, Y.lot, s.sz]} rotation-y={s.rotY} castShadow raycast={noRaycast} />
        </group>
      ))}
      <Trains line={line} geo={geo} material={material} clock={clock} />
    </group>
  );
}

/** One train each way. The front car has a cab; the last car is a cab turned round. */
function Trains({ line, geo, material, clock }: { line: Line; geo: { front: THREE.BufferGeometry; middle: THREE.BufferGeometry }; material: THREE.Material; clock: { t: number } }) {
  const runs = useMemo(
    () =>
      ([1, -1] as const).map((dir, i) => {
        const track = trackFor(line, dir);
        const tt = timetable(track, line);
        return { track, tt, phase: (i * tt.cycle) / 2 };
      }),
    [line],
  );
  const fronts = useRef<THREE.InstancedMesh>(null);
  const middles = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const middleCount = Math.max(1, line.cars - 2) * runs.length;
  useFrame(() => {
    let f = 0;
    let mid = 0;
    for (const run of runs) {
      const s = trainS(run.tt, clock.t + run.phase);
      for (let k = 0; k < line.cars; k++) {
        const p = carOnTrack(run.track, line, s, k);
        const isFront = k === 0;
        const isBack = k === line.cars - 1 && line.cars > 1;
        dummy.position.set(p.x, DECK_Y + 0.025, p.z);
        dummy.rotation.set(0, isBack ? p.rotY + Math.PI : p.rotY, 0);
        dummy.updateMatrix();
        if ((isFront || isBack) && fronts.current) fronts.current.setMatrixAt(f++, dummy.matrix);
        else if (middles.current) middles.current.setMatrixAt(mid++, dummy.matrix);
      }
    }
    if (fronts.current) fronts.current.instanceMatrix.needsUpdate = true;
    if (middles.current) {
      middles.current.count = mid;
      middles.current.instanceMatrix.needsUpdate = true;
    }
  });
  return (
    <>
      <instancedMesh ref={fronts} args={[geo.front, material, runs.length * 2]} castShadow frustumCulled={false} raycast={noRaycast} />
      <instancedMesh ref={middles} args={[geo.middle, material, middleCount]} castShadow frustumCulled={false} raycast={noRaycast} />
    </>
  );
}
