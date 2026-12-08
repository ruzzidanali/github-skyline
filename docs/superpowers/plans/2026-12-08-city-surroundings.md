# City Surroundings Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A coloured, low-poly, procedurally generated city with moving cars around the unchanged white contribution board.

**Architecture:** Pure, seeded generators in `src/lib/city/` produce a plain-data city plan (roads, lots, trees, lamps, parked cars) and traffic loops. Two R3F components render that plan with one InstancedMesh per kind; the scene adds fog, wider shadows and a longer zoom.

**Tech Stack:** Next.js 16, TypeScript, R3F 9, drei 10, three r180, GSAP, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-08-city-surroundings-design.md`

## Global Constraints

- Board (plinth + towers, `City.tsx`, `layout.ts`) is not changed.
- No new runtime dependencies.
- City is identical on every visit and every year: fixed seed `CITY.seed`, fixed board footprint `CITY.board = { width: 56, depth: 9 }` (54 weeks × pitch 1 + 2 × padding 1; 7 + 2).
- Cars drive on the left.
- Near-ring blocks height ≤ 3; maximum height anywhere ≤ 10.
- Density: `"full"` (desktop, extents ±83 × ±59.5, 40 cars) and `"lite"` (phones < 768 px wide, extents ±57 × ±33.5, 16 cars).
- City meshes never take pointer events (`raycast` disabled).
- With reduced motion turned on, cars don't move.
- STL export is unchanged. The poster includes whatever is on screen.

## Review Focus

1. Year switch (53 vs 54 week board) must not move the city. Pinned by the generator's fixed-footprint test (Task 1).
2. Night ↔ studio must fade fog and city windows together with the background. Check in the browser in Task 3.
3. Phones: lite density actually reduces the extents and car count. Pinned in Tasks 1 and 2.
4. Hover tooltips must not fire through city buildings. `raycast` is a no-op on every city mesh (Task 3 review).
5. With reduced motion turned on, cars stay still (Task 4 review).

---

### Task 1: Config, seeded random, city generator

**Files:**
- Modify: `src/config.ts`. Add `CITY`, plus `CITY_PALETTE` (facades, roofs, road `#5A5F66`, pavement `#D9D4CA`, grass `#8DBF6A`, cars).
- Create: `src/lib/city/random.ts`, `src/lib/city/generate.ts`
- Test: `tests/lib/city/generate.test.ts`

**Interfaces:**
- Produces:
  - `mulberry32(seed: number): () => number`
  - `type Rect = { x: number; z: number; w: number; d: number }` (centre + size)
  - `type Building = Rect & { h: number; color: string; roof: "flat" | "pitched"; roofColor: string; cast: boolean; activity: number }`
  - `type CityPlan = { plaza: Rect; roads: Rect[]; markings: Rect[]; pavements: Rect[]; parks: Rect[]; carparks: Rect[]; buildings: Building[]; trees: {x:number;z:number;s:number}[]; lamps: {x:number;z:number}[]; parked: {x:number;z:number;rot:number;color:string}[]; ring: { hx: number; hz: number } }`
  - `generateCity(density: "full" | "lite"): CityPlan`
- Street centre lines:
  - x lines: `±31, ±44, ±57, ±70, ±83`, plus `0, ±15.5` above and below the ring only.
  - z lines: `±7.5, ±20.5, ±33.5, ±46.5, ±59.5`.
  - Roads are 3 wide; the ring centre line is `hx 31, hz 7.5`. A road segment whose midpoint lies strictly inside the ring is skipped.

- [ ] Step 1: Write the tests:
  - `generateCity("full")` deep-equals a second call (deterministic).
  - No building, tree or parked car rect intersects the plaza rect `{x:0,z:0,w:62,d:15}` grown by the ring road (`|x|<32.5 && |z|<9`).
  - No building intersects any road rect.
  - Every building whose centre is within `|x|≤44 && |z|≤20.5` has `h ≤ 3`; all `h ≤ 10`.
  - The lite plan has every building inside ±57 × ±33.5 and fewer buildings than full.
  - Full has at least one of each: pitched roof, park, carpark.
  - `mulberry32(1)()` repeats across calls and lies in [0, 1).
- [ ] Step 2: Run `node /home/claude/skyline-tools/run.js . tests/lib/city/generate.test.ts`. Expected: FAIL (module missing).
- [ ] Step 3: Implement. Blocks are the cells between street centre lines, inset by 1.5 for road and 0.6 for pavement. Each block's kind is picked by seeded weights:
  - shophouse row: 1.6 m units along the long side, two back-to-back rows
  - houses: pitched roofs, 1–1.4 high
  - office/flats: 1–4 towers
  - park: with trees
  - carpark: with parked cars

  Height cap = 3 near the ring; beyond it, 3 + 7 × clamp(distance / 52). `cast` is true only near the ring. Lamps go every 6 units along the ring's outer pavement.
- [ ] Step 4: Run the same command. Expected: PASS.
- [ ] Step 5: Commit `feat(city): seeded city generator`.

### Task 2: Traffic loops (pure)

**Files:**
- Create: `src/lib/city/traffic.ts`
- Test: `tests/lib/city/traffic.test.ts`

**Interfaces:**
- Consumes: `CityPlan.ring`, `mulberry32`
- Produces:
  - `type Loop = { cx: number; cz: number; hx: number; hz: number }` (road centre line rectangle)
  - `type Car = { loop: Loop; dir: 1 | -1; offset: number; speed: number; color: string }`
  - `carPose(loop: Loop, dir: 1 | -1, s: number): { x: number; z: number; rotY: number }`, where `s` is the distance along the perimeter (wrapping)
  - `makeTraffic(density): Car[]`. Lengths are 40 (full) and 16 (lite).
- Left-hand rule: lane offset is 0.75 to the left of travel. For travel direction (dx, dz), left = (dz, −dx). `rotY = atan2(−dz, dx)`, so the car model faces +x.

- [ ] Step 1: Write the tests:
  - The car-count lengths.
  - For many `s`, the pose is 0.75 from the centre-line rectangle, on the left of its heading.
  - `carPose` at `s` and `s + perimeter` are equal.
  - Cars sharing a loop and direction are ≥ 2 units apart.
  - Every lite loop lies within ±57 × ±33.5.
- [ ] Step 2: Run. Expected: FAIL.
- [ ] Step 3: Implement. Loops:
  - ring (0, 0, 31, 7.5)
  - east and west blocks (±44, 0, 13, 20.5)
  - full only: outer (0, 0, 70, 33.5)

  Cars are spread evenly per lane.
- [ ] Step 4: Run. Expected: PASS.
- [ ] Step 5: Commit `feat(city): left-hand traffic loops`.

### Task 3: Surroundings component + scene wiring

**Files:**
- Create: `src/components/scene/Surroundings.tsx`
- Modify:
  - `src/components/scene/nightMaterial.ts`: add an optional window brightness, keeping the existing behaviour.
  - `src/components/scene/SkylineScene.tsx`: fog, shadow bounds, density, mounts.
  - `src/components/scene/CameraRig.tsx`: `maxDistance = d * 3`.

**Interfaces:**
- Consumes:
  - `generateCity`
  - `applyNightWindows`, `createNightUniforms`
  - the `aActivity` attribute, set from `Building.activity`
- Produces:
  - `<Surroundings density night reducedMotion />`
  - `useDensity(): "full" | "lite"` (exported from Surroundings)

- [ ] Step 1: Render:
  - ground, roads, markings, pavements, plaza, parks and carparks as instanced flat boxes, coloured with `setColorAt`
  - buildings as instanced unit boxes with the night-window material
  - pitched roofs as an instanced 3-sided cylinder (prism)
  - trees as trunk and cone instances
  - lamps as posts plus emissive heads that fade with night
  - parked cars

  Set `raycast={() => null}` on every mesh.
- [ ] Step 2: Scene changes:
  - linear fog (`near 70`, `far 150` full; `50` / `100` lite) whose colour lerps with the background
  - shadow camera ±70 × ±40
  - ground plane replaced by the city ground
- [ ] Step 3: Run `npm test` (existing suite + Task 1–2 tests, CI or locally). Expected: all pass.
- [ ] Step 4: Commit `feat(city): surroundings`.

### Task 4: Traffic component

**Files:**
- Create: `src/components/scene/Traffic.tsx`
- Modify: `SkylineScene.tsx` (mount)

**Interfaces:**
- Consumes: `makeTraffic`, `carPose`, `useDensity`
- Produces: `<Traffic density night reducedMotion />`

- [ ] Step 1: Draw instanced bodies (0.9 × 0.3 × 0.45), cabins, headlights (warm, front) and tail-lights (red, back). The lights are emissive and fade with night. `useFrame` advances `s += speed × dt` unless reduced motion is on.
- [ ] Step 2: Run the full test suite. Expected: PASS.
- [ ] Step 3: Commit `feat(city): moving traffic`. Update the README feature list, then zip the project without `node_modules`, `.next` or `.env.local`.
