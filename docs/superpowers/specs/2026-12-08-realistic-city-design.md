# GitHub Skyline: Realistic City — Design

Date: 2026-12-08 · Status: draft for approval · Builds on `2026-12-08-city-surroundings-design.md`

## Intent

The first city pass made a colourful town out of boxes. The user wants the structures to be
**realistic**: still a 3D cartoon, but cars, schools and malls should look like what they are,
and Kuala Lumpur's icons should be recognisable. The city becomes a stylised KL around the board.

## Decided by the user

- Realistic structures in a 3D cartoon style, "not just square blocks".
- Add schools, malls "and many more"; parks, a lake, waterfalls "and so on".
- Add KLCC (Petronas Twin Towers), TRX (Exchange 106), Merdeka 118 and KL Tower.
- **No building is taller than the board's tallest tower.** The board stays white and unchanged.
- Approach 3, the mix: Kenney CC0 kits for everyday buildings and cars; KL-specific pieces
  modelled in code.

## Goals

- At a glance it reads as a real city with KL character; each landmark is recognisable from
  its silhouette.
- Cars look like cars (sedans, taxis, vans, a bus) and still drive on the left.
- Everything keeps the existing rules: seeded and identical on every visit, light on phones,
  no tooltips from the city, cars stop with reduced motion, STL board-only.

## Non-goals

- Photorealism, textures from photos, or the real street map of KL.
- Interiors, pedestrians, trains/LRT (possible later).
- Anything driven by GitHub data.

## Anti-goals

- A landmark that doesn't look like itself (a wrong Petronas is worse than none).
- Anything taller than the board's tallest tower, or the board losing focus.
- A heavy page: kit files over ~3 MB in total, or jank on phones.

## Approaches considered

1. **Everything modelled in code:** no downloads, but the slowest route to good-looking generic
   buildings.
2. **Kenney kits for everything:** fast and polished, but no KL landmarks, lake or waterfall.
3. **Mix (chosen):**
   - Kenney kits for everyday buildings and cars.
   - Code for landmarks, special buildings and nature.

   This puts the effort where KL's character comes from.

## The design

### Height ladder (scene units; board towers reach 6)

| Piece | Height |
|---|---|
| Merdeka 118 (tallest landmark) | 6.0 |
| TRX Exchange 106 | 5.4 |
| Petronas Twin Towers | 5.2 |
| KL Tower, including its hill | 5.0 |
| Kit offices/towers (outer blocks) | ≤ 4.5 |
| Blocks next to the ring road | ≤ 3 (unchanged rule) |

Proportions within each landmark stay true. Only the overall size is scaled down.

### Where things go (camera looks from the front, +z)

Landmarks sit in the block row **behind** the board (−z), spread left to right so the camera
sees them all over the board, like a skyline backdrop:

```
   [hill + waterfall → lake]  KL Tower   KLCC + KLCC Park lake   Merdeka 118   TRX
 ═══════════════════════════════ street ═══════════════════════════════════════════
 ╔════════════════════════════ ring road ═══════════════════════════════════════╗
 ║                         [ WHITE BOARD ]                                      ║
 ╚══════════════════════════════════════════════════════════════════════════════╝
   shophouses · school · mall · mosque · houses · parks · car parks   (front and sides)
```

- **Waterfall:** a low green hill on the back-left edge. Water falls down its face into a lake
  at its foot.
- **KL Tower:** stands on its own small hill (Bukit Nanas), near the waterfall.
- **KLCC Park:** in front of the twin towers, with its lake and a fountain.
- The block layout, roads and traffic loops from the first pass stay. The landmark blocks
  replace whatever was generated there.

### Modelled in code (low-poly, flat-shaded, cartoon colours)

**Landmarks**

- **Petronas Twin Towers:**
  - The 8-pointed-star floor plan, extruded in tiers that step in toward the top.
  - The double-decker skybridge with its legs, pinnacles with spires, and silver-steel material.
- **Merdeka 118:** a faceted, tapering tower whose sides fold in toward the top (the "songket"
  facets), topped by a tall spire.
- **TRX Exchange 106:** a tapering, rounded-corner tower with its slanted glass crown.
- **KL Tower:**
  - A slim tapering shaft with the onion-shaped pod.
  - A deck under the pod, and the antenna mast above it.

**Special buildings**

- **School:** a U-shaped block in cream and blue, a field with a running track, and a flagpole.
- **Mall:** a long low building with a glass atrium or dome, an entrance canopy, and a car park
  beside it.
- **Mosque:** a main dome with minarets.
- **Hospital:** a white block with a red-cross sign. This is my addition under "many more".

**Nature**

- **Lake:** animated water with a gentle shimmer and a soft bank.
- **Waterfall:** a scrolling water strip down the hill face, with a mist puff where it lands.
- **Parks:** trees from the kit or code, with paths and benches.

### From the Kenney kits (CC0)

| Kit | Used for |
|---|---|
| City Kit (Commercial) | office towers, shops |
| City Kit (Suburban) | houses, fences, trees |
| Car Kit | sedan, taxi, SUV, van, police car, bus, truck |

- Only the models used are copied into `public/models/`, as `.glb`. Target: under 3 MB in total.
- Each model is drawn instanced: one draw call per model mesh, not per copy.
- Kit models keep Kenney's own colour palette, which already matches a cartoon city.
- Kit cars replace the two-box cars in the existing traffic system: same loops, same left-hand
  rule, scaled to the lane.

### Night mode

- **Landmarks light up:**
  - Petronas glows silver-white.
  - Merdeka 118 and TRX get facade light lines.
  - KL Tower's pod glows.
- Code-made buildings keep the window shader.
- Kit buildings dim, and get a warm emissive tint on their window colours where the kit's
  palette allows it.
- Cars keep their headlights and tail-lights.

### Unchanged

- The board, hover, stats, exports (the STL is board-only; the poster captures the view), sound.
- Seeded and deterministic city; lite density on phones (fewer blocks and cars, and all four
  landmarks still shown).

## Constraints

- Stack unchanged; drei's `useGLTF` loads the kits (already a dependency), so nothing new to
  install.
- The shell here can't download. **The user downloads the three Kenney kits and attaches the
  zips**, and I pick and convert the models.
- I can't render 3D here. Visual quality is checked from the user's screenshots, round by round.
- Delivered as a zip; the user pushes.

## Left to the builder

- Exact proportions and tier counts per landmark, within "recognisable from silhouette".
- Which kit models to use and where, within the height ladder.
- Water shader details, fog and light tuning.
