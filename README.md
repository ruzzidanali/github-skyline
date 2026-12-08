# GitHub Skyline

A year of code, built as an architect's model. Every day on GitHub becomes a
building; the busier the day, the taller it stands. White matte towers on a
light plinth, soft studio shadows, and a night mode where busy days light up.

**Live:** https://github-skyline-delta.vercel.app

## Features

- **3D city of contributions**: about 365 buildings drawn as a single instanced mesh (one draw call).
- **Rise and morph**: the city builds itself week by week; switching years morphs each building to its new height.
- **A stylised Kuala Lumpur around the board**: the Petronas Twin Towers in KLCC Park, Merdeka 118, TRX Exchange 106 and KL Tower on Bukit Nanas, modelled in code and kept below the board's tallest tower. Around them are a school, a hospital, a mall and a mosque, shophouses and homes, an office district, parks, lakes, a fountain and a waterfall. Cars and scooters keep left, and LRT and MRT trains run on elevated lines, stopping at their stations. A highway runs south to KLIA, where planes taxi, take off and land, and to the Sepang circuit, where F1 cars lap past the leaf-roofed grandstand. Switch to **KL time** and the sun follows the real clock in Kuala Lumpur, with afternoon thunderstorms (or pick Clear or Storm yourself). People walk the pavements and stroll round the board, and buses, ambulances, police cars and fire engines join the traffic. Turn the sound on and zoom in: you hear jets at KLIA, F1 cars at Sepang, the waterfall, the hospital's siren, birds in the parks and trains at the stations; zoom out and it's the city's hum. All of it is scenery: the white board in the middle is the data. Phones get a lighter version.
- **Hover** any building for its date and count.
- **Stats**: total, active days, longest and current streak, best day, busiest weekday, top languages.
- **Studio / Night**: a custom shader adds lit windows; busier days have more lights on.
- **Exports**: a 2400 × 3000 poster PNG, and an STL to 3D-print your year (fits 180 × 40 × 40 mm).
- **Ambient sound**: a soft city hum that gets busier on busier days (off until you turn it on).
- **Fallbacks**: no WebGL shows a 2D grid; `prefers-reduced-motion` skips the animations.

## Stack

Next.js 16 (App Router) · TypeScript · Tailwind CSS v4 · GSAP · three.js · React Three Fiber · drei · GitHub GraphQL API · Vitest · Vercel

## How it works

```
GitHub GraphQL ──▶ lib/github (server only, cached 1 h) ──▶ YearData
                                                              │
page.tsx (server) ──▶ <Skyline> (client) ──▶ R3F scene: InstancedMesh + plinth + lights
                         │                      └─ night-window shader (onBeforeCompile)
                         ├─ /api/skyline?year=  (year switching)
                         ├─ StatsPanel · YearTimeline · Tooltip · ModeToggle
                         └─ exports (poster PNG, STL) · Web Audio ambience
```

Pure logic (parsing, stats, height scale, layout, morphing, STL geometry) lives
in `src/lib` and is unit-tested; the scene only renders it.

## Run locally

```bash
cp .env.example .env.local   # add a GitHub token (see below)
npm install
npm run dev
npm test
```

**GITHUB_TOKEN:** create a fine-grained personal access token at
github.com/settings/personal-access-tokens with **Public repositories (read-only)**
access and no extra permissions. It is only used on the server.

The username lives in `src/config.ts` (`GITHUB_LOGIN`).

## Credits

City buildings, homes, trees and cars are from Kenney's City Kit (Commercial), City Kit (Suburban) and Car Kit, released under CC0 (www.kenney.nl). `scripts/pack-kits.py` packs the models used into `public/models/`.
