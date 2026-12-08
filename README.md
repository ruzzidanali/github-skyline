# GitHub Skyline

A year of code, built as an architect's model. Every day on GitHub becomes a
building; the busier the day, the taller it stands. White matte towers on a
light plinth, soft studio shadows, and a night mode where busy days light up.

**Live:** https://github-skyline-delta.vercel.app

## Features

- **3D city of contributions**: about 365 buildings drawn as a single instanced mesh (one draw call).
- **Rise and morph**: the city builds itself week by week; switching years morphs each building to its new height.
- **A living city around the board**: a seeded low-poly town of shophouses, houses, offices, parks and car parks, with cars driving on the left. Scenery only: the white board in the middle is the data. Phones get a lighter version.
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
