# GitHub Skyline: Explore view and the real Sepang — Design

Date: 2026-12-08 · Status: requested by the user, details are my calls

## Requests
1. "That's not Sepang": redraw the circuit from the satellite photo the user sent.
2. "Make an option to not focus on the commit buildings, so it can free roam the whole map."

## Sepang
- I traced the racing line point by point from the photo, in race order, and checked it against the photo.
- It is mapped at 0.2 scene units per photo pixel, with north pointing away from the city, so seen from the
  default camera it looks the same as the photo.
- The double grandstand sits between the straights, and the pits sit north of the main straight.
- A test checks that the track never runs into itself.

## Explore view (my calls)
- **Toolbar toggle:** "◎ Board" (the default, as before) and "✥ Explore".
- **Explore:**
  - Drag to orbit. Right-drag or two fingers pan along the ground. Scroll or pinch zooms toward the cursor.
  - The zoom range is 2.5 (street level) to 320 (the whole map), and the camera tilts almost to the horizon.
  - WASD and the arrow keys fly along the ground, and Shift speeds this up. The speed scales with height.
  - The spot the camera looks at stays inside the map (x ±125, z −135…70), which includes KLIA and Sepang.
  - Fog and the shadow-casting light follow where you look, so the whole map stays clear and shadowed.
  - A one-line hint shows how to move.
- **Back to Board:** the camera flies back to the board framing over 1.6 s. Resizing the window or switching years
  never moves the camera in either view.
- With reduced motion turned on, it jumps instead of flying.
