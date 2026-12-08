# GitHub Skyline: KLIA, Sepang and the Highway — Design

Date: 2026-12-08 · Status: approved ("Follows you": the user took my picks and order)

Batch 1 of 3. The next batches are trains and motorcycles, then the day cycle and the
thunderstorm.

## Intent

Grow the stylised KL with two icons from the south: KLIA (the airport) and the Sepang F1
circuit, linked to the city by a highway. Cars use the highway, planes take off and land, and
the Car Kit's race cars lap Sepang. As with the rest of the city, it is scenery.

## Decisions (mine, handed over by the user)

- **Where:** a southern outskirts zone beyond the far edge of the city (−z, behind the board
  and the landmarks), from z −78 to −122.
  - KLIA sits on the left (x −80 … −10), Sepang on the right (x 15 … 75).
  - It shows faintly through the haze in the default view and fully when you zoom out.
  - Both densities include it; phones already see the city from further away.
- **Highway:** a dual carriageway loop from the city's outer street down to z −75, along the
  zone, and back up.
  - It is a new traffic loop (rectangle, cx 0, hx 44), so existing cars drive it and keep left.
  - The ground plane grows to cover the zone.
- **KLIA:**
  - Runway along x at z −112 (x −76 … −14), with a parallel taxiway at z −107.5, an apron, and
    the satellite terminal (X-shaped, with gates and parked planes).
  - The main terminal has the "forest" roof (a grid of hypar shell modules), and the control
    tower has its torch-shaped top.
  - A thin elevated line links the main terminal to the satellite.
  - All of it is modelled in code, at or under 3 high (the control tower may reach 3).
- **Planes:**
  - A low-poly airliner modelled in code, in a generic white/blue/red livery with no airline
    branding.
  - Two planes run one continuous loop, half a cycle apart: taxi → line up → take-off roll →
    climb → wide circuit beyond the airport → approach → landing → roll-out → taxi.
  - They bank in turns and pitch on climb and descent. Maximum altitude is 10.
- **Sepang:**
  - A closed racing line shaped after the real circuit: main and back straights side by side,
    the double grandstand with its leaf roof between them, hairpins at both ends, and the
    twisty infield.
  - It is drawn as an asphalt ribbon with red/white kerbs on tight corners, plus a pit
    building and grass runoff.
- **F1 cars:** the Car Kit's `race` and `race-future`, two of each, lapping at about 3× city
  traffic speed, evenly spaced, following a smooth closed spline.
- **Night:** runway edge lights and the terminal glow; plane strobe and nav lights; the
  grandstand floodlights. All of it is faded with the existing night uniform.
- With reduced motion turned on, planes and race cars stay still. Nothing takes pointer
  events. The STL stays board-only.

## Non-goals

- Exact real-world distance or scale (KLIA is about 50 km away in reality), the real runway
  count, or real airline liveries.
- Any data links (planes per commit etc.); they were listed as optional ideas, not picked.

## Constraints

- Pure, tested path maths:
  - `flightPose` (loop closure, ground roll at y 0, altitude cap)
  - `trackPose` (closed, on the track, constant spacing)
  - zone layout (inside the zone, no overlap with the city, the highway connecting to the
    city edge)
- Previewed offline with the matplotlib renderer before delivery.
- No new dependencies. Kit repack adds `race` and `race-future` (< 3.2 MB total assets).
