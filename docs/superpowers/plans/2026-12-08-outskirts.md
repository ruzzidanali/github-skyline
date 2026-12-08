# KLIA, Sepang and Highway Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Add the southern outskirts (KLIA, Sepang, highway) with animated planes and F1 cars.

**Spec:** `docs/superpowers/specs/2026-12-08-outskirts-design.md`

## Global Constraints

- Zone z −78 … −122. KLIA x −80 … −10, Sepang x 15 … 75. Highway loop `{cx: 0, cz: (edge − 75) / 2, hx: 44}`.
- Buildings ≤ 3 (control tower ≤ 3). Planes fly ≤ 10.
- Reduced motion: planes and race cars hold still. `raycast` disabled.

## Review Focus

1. A plane's loop has no jump at the wrap point (position continuous). Pinned by the `flightPose` wrap test.
2. Race cars stay on the ribbon at the hairpins (spline vs ribbon from the same samples). Pinned by the `trackPose` on-line test.
3. The highway loop on phones (lite, edge −33.5) still reaches the zone. Pinned by a test.
4. The outskirts must not overlap city blocks or roads. Pinned by a test.
5. Fog must not hide the zone when zoomed out. Checked by the preview and the fog maths review.

### Task 1: Kit repack + outskirts plan
- Files: `scripts/pack-kits.py` (adds race, race-future), `src/lib/city/outskirts.ts`, `tests/lib/city/outskirts.test.ts`, `src/lib/city/traffic.ts` (highway loop)
- Produces:
  - `planOutskirts(density): Outskirts` with `roads, klia{runway, taxiway, apron, terminal, satellite, tower, gates[]}, sepang{centre: [x, z][], grandstand, pits, runoff}`
  - `HIGHWAY_BOTTOM = -75`

### Task 2: Paths
- Files: `src/lib/city/paths.ts`, `tests/lib/city/paths.test.ts`
- Produces:
  - `closedSpline(points, samples): PathData`
  - `trackPose(path, s): {x, z, rotY}`
  - `flightPath(): FlightPath`
  - `flightPose(path, t): {x, y, z, yaw, pitch, roll}`
  - `RACE_CARS(density): {model, offset, speed}[]`

### Task 3: Meshes
- Files: `src/lib/city/airport.ts` (`airliner`, `kliaTerminal`, `satellite`, `controlTower`), `src/lib/city/circuit.ts` (`grandstand`, `pitBuilding`)
- Tests: well-formed meshes, ≤ 3 high, sizes.

### Task 4: Components + preview + zip
- Files: `src/components/scene/Outskirts.tsx`; mount it in `Surroundings`; ground extended.
- Render an aerial preview of the zone, iterate, update the README, zip.
