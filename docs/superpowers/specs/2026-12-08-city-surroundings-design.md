# GitHub Skyline: City Surroundings — Design

Date: 2026-12-08 · Status: draft for approval

## Intent

The contribution board is the centrepiece, a white marble monument. The user wants a
colourful, lived-in city around it: streets, moving cars, buildings and properties.
The point is atmosphere. The skyline should feel like a place, not a chart on a table.

## Decided by the user

- The board (plinth + day towers) stays **exactly as it is**. Nothing is added inside it.
- New things go **around** the board.
- Style: **coloured, living city** (option B), not an all-white model.
- Build approach: **procedural low-poly in code** (option 1). Landmarks
  (mosque dome, petrol station, bus, etc.) come later, as a separate piece of work.

## Goals

- Read instantly as a small city: streets, cars driving past, mixed buildings, parks.
- Board stays the hero: it is the only white thing, and it stays in the centre of the view.
- Same city on every visit and every year switch (fixed seed).
- Smooth on phones.
- Works with Night mode: lit windows, headlights and tail-lights, street lamps.

## Non-goals

- Anything driven by GitHub data. The surroundings are scenery only.
- Landmarks and hand-made models (later piece of work).
- Pedestrians, traffic lights, junction logic, collisions between cars.

## Anti-goals (a failure even if it technically works)

- The city overpowers the board: too tall nearby, too busy, or the board no longer
  the focus.
- A heavy or janky page, especially on phones.
- The city reshuffling between visits or when the year changes.
- Hover tooltips firing on city buildings.

## Approaches considered

1. **Procedural low-poly in code (chosen).** Boxes, pitched roofs, two-box cars and
   cone trees, all instanced. No assets, light page, lighting and Night mode just work.
   Toy-like look (Mini Motorways / Monument Valley).
2. **Free model kit (e.g. Kenney City Kit).** More charming detail, but 5–15 MB of
   files the user would have to download and add, and the windows are baked in so
   Night mode is harder. Rejected for weight.
3. **Hybrid with hand-made landmarks.** The most character, but the most work.
   Deferred: landmarks come next, on top of option 1.

## The design

### Layout (top view)

```
 ┌───────────────────────────── fog fades to background ─────────────────────────────┐
 │  tall blocks   ·   offices   ·   tall blocks   ·   offices   ·   tall blocks      │
 │ ═════════════════════════════ street grid ═══════════════════════════════════════ │
 │  shophouses · houses · park · car park · shophouses · houses · park               │
 │ ╔═════════════════════════════ ring road ═════════════════════════════════════╗   │
 │ ║  plaza / pavement                                                          ║   │
 │ ║           [ WHITE BOARD: unchanged plinth + day towers ]                   ║   │
 │ ║  plaza / pavement                                                          ║   │
 │ ╚════════════════════════════════════════════════════════════════════════════╝   │
 │  shophouses · houses · park · ...                                                 │
 └───────────────────────────────────────────────────────────────────────────────────┘
```

- **Plaza:** a light pavement apron around the plinth, about 1.5 units wide.
- **Ring road:** two lanes around the plaza, with dashed centre markings.
- **Street grid:** beyond the ring road, streets about 3 units wide cut the ground into
  blocks of roughly 10 × 10 units. The grid extends to about ±90 in x and ±60 in z.
  Linear fog fades the edge into the background colour, so there is no visible end.
- The city's footprint is based on a **fixed 54-week board size**, not the current
  year's size, so nothing shifts when the year changes.

### What fills the blocks (seeded random mix)

- **Shophouses:** rows of 2–3 storey narrow units in pastel facades with darker roof
  caps (a Malaysian high-street feel).
- **Terrace and landed houses:** low, with pitched roofs.
- **Offices and flats:** taller boxes with banded windows.
- **Parks:** grass plus cone trees.
- **Car parks:** flat grey lots with a few parked cars.

**Height rule:** blocks next to the ring road stay below the board's mid-height
(≤ 3 units; the board's towers go up to 6). Height grows with distance up to about
10 at the edge, so the outer city frames the board like a backdrop.

**Palette (proposal):** terracotta, mint, butter yellow, sky blue, coral, sage and
cream facades; darker roof variants; road #5A5F66; pavement #D9D4CA; grass #8DBF6A;
car colours from the same set plus white and black.

### Cars

- Instanced two-box cars that loop the ring road and a few grid streets.
- **They drive on the left**, as in Malaysia.
- About 40 on desktop and 16 on phones, each at a steady speed with small variation.
- With reduced motion turned on, the cars sit parked and don't move.

### Night mode

- Surrounding buildings get the same kind of window shader as the board, but with a
  fixed seeded pattern, so roughly 30–50% of windows are lit.
- Cars show warm headlights at the front and red tail-lights at the back (emissive).
- Street lamps along the ring road glow.

### Camera, interaction and export

- The camera still frames the board on load, with the same intro flight. The city fills
  the margins and runs off-screen.
- The zoom-out limit increases so people can pull back and see the whole city.
- City meshes **ignore the pointer**, so tooltips appear only for board towers.
- **STL export:** board only, unchanged.
- **Poster:** captures the current view, so it now includes the city.
- **Social preview image (OG):** unchanged.

### Performance

- One InstancedMesh per kind (buildings, roofs, windows if separate, trees, cars,
  lamps).
- Roads and markings are a few merged planes.
- Target: roughly 15 draw calls added.
- Shadow camera bounds widen to cover the near city. Only the board and the ring of
  blocks next to it cast shadows; everything receives them.
- Phones get a reduced density setting with fewer cars and fewer outer blocks.

## Constraints

- Stack stays Next.js, TypeScript, Tailwind, GSAP, R3F, drei and three. No new runtime
  dependencies.
- Existing tests stay green. The new layout logic is pure functions with Vitest tests:
  - it is deterministic
  - nothing overlaps the plinth, plaza or roads
  - the near-ring height cap holds
  - car paths stay on road lanes, on the left side
- Delivered as a zip of the project (user preference), not pushed to GitHub by me.

## Left to the builder

- Exact block sizes, storey heights, window spacing, fog distances, car speeds.
- Exact colours within the palette direction above.
- How windows are drawn on city buildings (shader vs. instanced quads), within the
  draw-call budget.
