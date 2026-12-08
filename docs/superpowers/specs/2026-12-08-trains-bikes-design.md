# GitHub Skyline: Trains and Motorcycles — Design

Date: 2026-12-08 · Status: batch 2 of 3, approved ("Follows you"); details are my calls

## Trains
- **Two elevated lines** on viaducts above the street centre lines, about 1.4 up on pillars, so cars drive underneath.
  - **LRT:** a loop on the streets x ±57 and z ±20.5. It passes behind the landmarks and in front of the specials.
  - **MRT:** the outer loop, x ±70 and z ±33.5 (desktop only; phones get the LRT only).
  - Corners are rounded like real track.
- **Stations:** four per line, at the middle of each side. Each has a platform under a canopy over the street and
  a stair tower down to the pavement.
- **Trains:** made in code. LRT sets are 2 cars, white with a red stripe; MRT sets are 3 cars, white with a green
  stripe. Livery is generic, with no operator branding. Each line runs 2 trains, spaced half a loop apart.
- **Motion:** each train speeds up, cruises and slows to stop at every station for 3 s, then moves on. The cars
  follow the curve one behind another.
- **Night:** windows glow, and the viaducts get a line of soft lights.

## Motorcycles
- Small scooters ("kapcai") with riders, modelled in code. The bike body, helmet and shirt are tinted per bike
  from a colour set; the wheels and seat stay dark.
- They ride the same loops as the cars, on the left, close to the kerb (1.22 from the road's centre line), so
  they filter past cars without touching them. They are faster than cars (3.5–4.8).
- Desktop has 30, phones 12.
- They show a headlight at night. With reduced motion turned on they stay still. They take no pointer events.

## Tests
- Viaducts follow street centre lines and keep out of every building lot.
- Stations fit over the street.
- Train timing: trains stop at stations, the position is continuous across the loop's wrap point, trains on a
  line never overlap, and the cars stay a fixed distance apart.
- Bikes keep left, stay clear of the car lane, and keep their spacing.
