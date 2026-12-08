# GitHub Skyline: design

**Owner:** Ruzzidan (github.com/ruzzidanali) · **Date:** 2026-12-08 · **Status:** approved direction, plan pending review

## What it is

A portfolio site that turns one GitHub user's contribution calendar into a 3D
**architect's model** of a city: one building per day, height by contribution
count, set on a white plinth under soft studio light. For now it shows only
**ruzzidanali** (the code keeps the username in one config value so
any-username search can be added later).

## Decisions (from Ruzzidan)

1. Whose city: **only ruzzidanali** for now.
2. Look: **architect's model**: white matte buildings, light plinth, soft shadows, museum feel.
3. Extras: **include** 3D-print export (STL) and ambient sound.

## Experience

1. **Load:** page opens on the current year. Camera eases in from high and wide; buildings rise week by week (GSAP stagger); total counts up ("1,284 contributions in 2026").
2. **Explore:** drag to orbit (limited angles, no going under the plinth), scroll or pinch to zoom within limits. Hover or tap a building to see `Tue 14 Oct · 23 contributions`.
3. **Year timeline:** every year the account has contributions for, oldest to newest. Switching years morphs each building from its old height to its new one; it does not remount.
4. **Stats panel:** total, active days, longest streak, current streak (current year only), best day, busiest weekday, top 5 languages by share of owned non-fork repos.
5. **Light mode:** `Studio` (default, daylight) and `Night` (dark room, buildings show warm lit windows; more windows on busier days).
6. **Exports:**
   - **Poster PNG:** 2400 × 3000 image of the current view with username, year and total set as a caption.
   - **STL for 3D printing:** the city as one watertight-enough printable mesh in millimetres, fitting a 180 × 40 × 40 mm box.
7. **Sound:** off by default, never autoplays. When switched on: a soft city ambience whose busyness follows the hovered day's activity (quiet on empty days, busier on big days).
8. **Sharing:** the site has a social preview image (Open Graph) showing a flat version of the current year's city.
9. **Fallbacks:** no WebGL shows a flat 2D contribution grid with the same stats; `prefers-reduced-motion` skips the rise and morph animations.

## Visual language

- Background `#E9E6E0`; plinth `#EDEAE4`; buildings `#F7F5F0`; zero-day stubs `#E2DED6`.
- Night: background `#14161A`; window light `#FFD58A`.
- Typography: one grotesk for UI, mono for numbers and labels, a light serif for the year.
- Studio light: one warm key light with soft shadows plus a cool ambient fill. No coloured buildings; activity reads from height only.

## Data

- Source: GitHub GraphQL API (`contributionsCollection` → `contributionCalendar`, `contributionYears`; owned non-fork repos' `primaryLanguage`).
- Auth: a server-only `GITHUB_TOKEN` (fine-grained, read-only public data). Never sent to the browser.
- Caching: one hour per year (`revalidate: 3600`).
- Days after "today" (Asia/Kuala_Lumpur) are not built.

## Out of scope (for now)

Any-username search, user accounts, private-contribution toggles, engraved text in the STL.
