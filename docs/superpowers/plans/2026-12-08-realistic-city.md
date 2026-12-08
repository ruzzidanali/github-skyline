# Realistic City Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the box city with Kenney kit buildings and cars, add code-modelled KL landmarks, special buildings and nature, all under the board's height.

**Architecture:**
- A Python packer turns the chosen Kenney GLBs into three compact GLBs (cars, shops, houses): node transforms are baked in, tangents dropped and the texture embedded.
- The pure generator places kit items, special lots and the landmark district.
- Landmark, special-building and nature meshes are pure TS mesh builders (positions, normals, colours), so they can be unit-tested and previewed offline with a matplotlib renderer.
- Thin R3F components draw everything instanced.

**Tech Stack:** Next.js 16, TS, R3F 9, drei `useGLTF`, three r180, Vitest; Python (packer, previews only).

**Spec:** `docs/superpowers/specs/2026-12-08-realistic-city-design.md`

## Global Constraints

- **Height ladder:**
  - Merdeka 118 = 6.0, TRX = 5.4, Petronas = 5.2, KL Tower with hill = 5.0
  - kit towers ≤ 4.5
  - blocks next to the ring ≤ 3
  - nothing > 6 (`SCENE.maxHeight`)
- Board unchanged. Seeded and deterministic. Lite density keeps all four landmarks.
- Kit assets in `public/models/` total < 3 MB.
- City meshes ignore pointer events. Cars still with reduced motion. Cars keep left.
- No new npm dependencies.

## Review Focus

1. The kit GLB fails to load (404 / offline). The board and the code-made city must still render. Kit meshes sit inside their own `<Suspense fallback={null}>` and an error boundary.
2. Kit model front orientation: fronts face the nearest street. Check in the preview render (Task 2).
3. Lite density: the landmark district sits within ±57 × ±33.5 (Task 2 test).
4. The night fade applies to landmark lights as well as windows (Task 4 review).
5. A landmark overlapping a road or a lot edge (Task 2 test: landmark footprints inside their lots).

---

### Task 1: Pack the kits

**Files:**
- Create: `scripts/pack-kits.py`, `public/models/{cars,shops,houses}.glb`
- Create: `src/lib/city/kit.ts` (model catalogue: name → size [w, h, d] at scale 1, front = +z)

**Interfaces:**
- Produces:
  - `KIT: Record<KitName, { file: "cars" | "shops" | "houses"; size: [number, number, number] }>`
  - `type KitName = string` (union of the chosen models)

Selected models:

| File | Models |
|---|---|
| cars | sedan, taxi, suv, van, police, hatchback-sports, delivery, truck |
| shops | building-a … h, building-l, building-m, skyscraper-a, b, c, e, low-detail-building-a … m |
| houses | building-type-a, b, c, d, f, k, m, o, t, plus tree-large and tree-small |

- [ ] Run `python3 -I scripts/pack-kits.py <kits dir> public/models`. Expected: three GLBs; it prints each model's bounding size; total < 3 MB.
- [ ] Verify: the generated `kit.ts` sizes match the printed sizes, and three of GLTFLoader's needs are met (one mesh per model, one material, embedded PNG).
- [ ] Commit.

### Task 2: Generator v2

**Files:**
- Modify: `src/lib/city/generate.ts`
- Test: `tests/lib/city/generate.test.ts`

**Interfaces:**
- Produces, on `CityPlan`:
  - `kit: KitItem[]`, where `KitItem = { model: KitName; x; z; rotY; scale }`
  - `specials: Special[]`, where `Special = { kind: "school" | "mall" | "mosque" | "hospital"; x; z; w; d; rotY }`
  - `landmarks: Landmark[]`, where `Landmark = { kind: "klcc" | "merdeka118" | "trx" | "kltower"; x; z }`
  - `nature: { hills: Hill[]; lakes: Rect[]; waterfall: { x; z; top; bottom; width } }`
- `buildings` (boxes) is kept only for code-made fill; kit items replace shophouses, houses and offices.

Landmark district (back row, z ∈ [−33.5, −20.5]):

| Cell centre x | Piece |
|---|---|
| −50.5 | hill and waterfall, with the lake in the cell in front |
| −37.5 | KL Tower on a small hill |
| −7.75 | KLCC, with KLCC Park and lake in the near-row cell in front |
| 23.25 | Merdeka 118 |
| 37.5 | TRX |

Specials (front near row, z ∈ [7.5, 20.5]):

| Cell centre x | Special |
|---|---|
| −37.5 | school |
| −23.25 | hospital |
| 23.25 | mall |
| 37.5 | mosque |

- [ ] Tests:
  - It stays deterministic.
  - Every kit item's rotated footprint lies inside a lot and off every road.
  - Kit height (size.y × scale) is ≤ the cap: 3 near, 4.5 elsewhere.
  - Landmarks: all four are present in full and lite; heights from `LANDMARK_HEIGHT` are 6 > 5.4 > 5.2 > 5.0 and none > `SCENE.maxHeight`.
  - Specials: all four are present.
  - Nature: one waterfall, at least two lakes.
  - Lite: everything lies within ±57 × ±33.5.
  - Kit fronts face outward: for each shop item, the rotated +z points to the nearer lot edge.
- [ ] Run → FAIL. Implement. Run → PASS. Render a top-down preview PNG with the Python previewer and check it. Commit.

### Task 3: Landmark and special mesh builders (pure)

**Files:**
- Create:
  - `src/lib/city/mesh.ts`: `type MeshData = { positions: number[]; normals: number[]; colors: number[] }`, plus helpers `prismFromPolygon`, `taperedPrism`, `cylinder`, `merge`
  - `src/lib/city/landmarks.ts`: `petronas()`, `merdeka118()`, `trx()`, `klTower()`
  - `src/lib/city/specials.ts`: `school(w, d)`, `mall(w, d)`, `mosque(w, d)`, `hospital(w, d)`
  - `src/lib/city/nature.ts`: `hill(r, h)`
- Test: `tests/lib/city/meshes.test.ts`

**Interfaces:**
- Produces:
  - Every builder returns `MeshData`, base at y = 0, centred on the origin, front facing +z.
  - `LANDMARK_HEIGHT = { merdeka118: 6, trx: 5.4, klcc: 5.2, kltower: 5 }`

Shape notes:

| Builder | Shape |
|---|---|
| `petronas` | Two towers, each built from the 8-point star (two rotated squares) unioned with 8 small circles (approximate with a 16-point star polygon). Extruded in tiers that step in (6 tiers), a tapering pinnacle and a spire. Skybridge at 0.45 h between them. Silver colour. |
| `merdeka118` | 5 tapering faceted (diamond-cut) sections whose cross-section is an elongated octagon with folded faces, a crown and a spire to 6. |
| `trx` | A rounded-rectangle footprint tapering to 85%, with a sloped glass crown cut. |
| `klTower` | Hill excluded. Shaft taper, onion pod (lathe), antenna. |

- [ ] Tests:
  - Each builder's max y equals its `LANDMARK_HEIGHT` (±0.01).
  - Positions length is a multiple of 9 (whole triangles).
  - Normals are unit length.
  - Petronas has 2 tower x-clusters.
  - Specials fit inside (w, d) and are ≤ 3 high.
- [ ] Run → FAIL → implement → PASS.
- [ ] Render side-elevation previews of each landmark with the Python previewer, compare them against reference silhouettes, and iterate until recognisable.
- [ ] Commit.

### Task 4: Components

**Files:**
- Create:
  - `src/components/scene/Kit.tsx`: `useGLTF` per file; one InstancedMesh per model from the plan; `Suspense` and an error boundary
  - `src/components/scene/Landmarks.tsx`: meshes from `MeshData`, vertex colours, night emissive lights
  - `src/components/scene/Nature.tsx`: hills, lakes (animated water shader), waterfall (scrolling strip and mist), fountain
- Modify:
  - `Surroundings.tsx`: drop the box buildings for kit items; draw specials
  - `Traffic.tsx`: kit car geometry per car model
  - `traffic.ts`: `Car.model`

- [ ] Run the full pure test suite → PASS.
- [ ] Syntax-check the components with the TS transpiler.
- [ ] Commit.

### Task 5: Preview, README, zip

- [ ] Render a full-scene preview (front camera, the same angle as the site) with the Python previewer. Fix anything that looks wrong.
- [ ] Update the README credits (Kenney CC0).
- [ ] Zip without `.git`, `node_modules` or `.env.local`.
