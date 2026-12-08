# GitHub Skyline Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Next.js site that renders ruzzidanali's GitHub contribution calendar as an interactive 3D architect's-model city, with year morphing, stats, studio/night lighting, poster and STL export, and ambient sound.

**Architecture:** A server-only data layer fetches and caches GitHub GraphQL data and turns it into plain `YearData`/`Stats` objects (pure, unit-tested). The page server-renders the current year and hands it to one client `Skyline` component: an R3F scene with a single `InstancedMesh` for all buildings, plus DOM panels. Year switches hit a cached route handler; GSAP tweens per-instance heights between years.

**Tech Stack:** Next.js 16 (App Router), TypeScript, Tailwind CSS v4, GSAP 3.13 (+ `@gsap/react`), three ≥0.180, @react-three/fiber 9, @react-three/drei 10, Vitest + @testing-library/react (jsdom), Web Audio API, Vercel.

**Spec:** `docs/superpowers/specs/2026-12-08-github-skyline-design.md`

## Global Constraints

- Stack must be Next.js, TypeScript, Tailwind CSS and GSAP (owner's rule for every front-end project).
- Username lives in one place: `src/config.ts` → `export const GITHUB_LOGIN = "ruzzidanali"`.
- `GITHUB_TOKEN` is read only on the server (`process.env.GITHUB_TOKEN` inside `src/lib/github/*` and route handlers). It must never appear in client bundles.
- Timezone for "today": `Asia/Kuala_Lumpur`. Dates stay as `"YYYY-MM-DD"` strings end to end; never parse them with `new Date(str)` for display (avoids UTC day shifts).
- GitHub fetches use `next: { revalidate: 3600 }`.
- Colours: background `#E9E6E0`, plinth `#EDEAE4`, building `#F7F5F0`, zero-day stub `#E2DED6`; night background `#14161A`, window light `#FFD58A`.
- Scene units: building footprint `0.8`, pitch `1.0` (gap 0.2), plinth padding `1.0`, plinth thickness `0.6`.
- STL units are millimetres; the whole model must fit inside 180 × 40 × 40 mm.
- Poster size: 2400 × 3000 px.
- Sound never starts without a user click; it is off on every page load.
- `prefers-reduced-motion: reduce` → no rise or morph tweens (set final heights instantly).
- No WebGL → render `FlatGraph` instead of the canvas.

## Review Focus

1. **Dates shifting by a day.** "2026-10-14" must show as `Tue 14 Oct` for a visitor in any timezone (KL is UTC+8; `new Date("2026-10-14")` is UTC midnight). Pinned in Task 1 (`formatDay` test with `TZ=America/Los_Angeles`).
2. **One huge day flattening the city.** A single 300-contribution day must not make every other building a stub. Heights scale to the 95th percentile, capped and square-rooted. Pinned in Task 3 (`scaleMax` outlier test).
3. **Future and partial weeks.** The current year must not build days after today, and January's first partial week must start on the correct weekday row. Pinned in Task 2 (`parseCalendar` tests).
4. **Empty year or new account.** A year with 0 contributions shows a flat plinth of stubs and "0 contributions", with no NaN heights or divide-by-zero. Pinned in Tasks 3 and 5.
5. **GitHub failing.** A missing or bad token, or rate limiting, shows a calm error panel with a retry, and the year switcher keeps the previous city on screen. Pinned in Tasks 2 and 4.

---

## File Structure

```
src/
  config.ts                       GITHUB_LOGIN, TIMEZONE, palette, scene + print constants
  lib/
    skyline/
      types.ts                    Day, YearData, Stats, LanguageShare, Profile
      dates.ts                    todayIn(tz), formatDay(date), weekdayName(i), isAfter(a, b)
      stats.ts                    computeStats(year, today)
      heights.ts                  scaleMax(days), heightFor(count, max)
      layout.ts                   layoutCity(year) → TowerSlot[]; morphTargets(prev, next)
      languages.ts                languageShares(repos)   (Task 2)
    github/
      query.ts                    CALENDAR_QUERY, PROFILE_QUERY (strings)
      client.ts                   fetchYear(login, year, today), fetchProfile(login)
      parse.ts                    parseCalendar(raw, year, today) → YearData
      errors.ts                   SkylineError + codes
    export/
      poster.ts                   renderPoster(canvas, meta) → Promise<Blob>
      stl.ts                      buildPrintable(year, max) → BufferGeometry; toSTL(geo) → Blob
    sound/
      ambience.ts                 createAmbience(ctx) → Ambience; levelFor(count, max)
  app/
    layout.tsx, globals.css, page.tsx
    api/skyline/route.ts          GET ?year=YYYY → YearData JSON
    opengraph-image.tsx           flat city preview (next/og)
  components/
    Skyline.tsx                   client root: state (year, mode, sound), panels + scene
    scene/SkylineScene.tsx        Canvas, camera, lights, OrbitControls, shadows
    scene/City.tsx                InstancedMesh towers + plinth, rise/morph tweens, hover
    scene/nightMaterial.ts        onBeforeCompile window pattern for Night mode
    ui/YearTimeline.tsx, StatsPanel.tsx, Tooltip.tsx, ModeToggle.tsx,
       ExportMenu.tsx, SoundToggle.tsx, ErrorPanel.tsx, FlatGraph.tsx
tests/                            mirrors src/lib/** and a few components
```

---

### Task 1: Scaffold, config and date helpers

**Files:**
- Create: `package.json`, `tsconfig.json`, `next.config.ts`, `postcss.config.mjs`, `vitest.config.ts`, `.gitignore`, `.env.example` (`GITHUB_TOKEN=`), `src/app/layout.tsx`, `src/app/globals.css`, `src/app/page.tsx` (placeholder heading)
- Create: `src/config.ts`, `src/lib/skyline/types.ts`, `src/lib/skyline/dates.ts`
- Test: `tests/lib/skyline/dates.test.ts`

**Interfaces:**
- Produces:
  - `type Day = { date: string; count: number; weekday: number /*0=Sun*/; week: number /*0-based column*/ }`
  - `type YearData = { year: number; total: number; days: Day[]; weeks: number; years: number[] }`
  - `type Stats = { total: number; activeDays: number; longestStreak: number; currentStreak: number | null; bestDay: Day | null; busiestWeekday: string | null }`
  - `type LanguageShare = { name: string; color: string; share: number /*0..1*/ }`
  - `type Profile = { login: string; name: string | null; avatarUrl: string; languages: LanguageShare[] }`
  - `todayIn(tz: string, now?: Date): string` → `"YYYY-MM-DD"`
  - `formatDay(date: string): string` → `"Tue 14 Oct"`
  - `weekdayName(i: number): string` → `"Sunday"`…`"Saturday"`
  - `isAfter(a: string, b: string): boolean` (string compare of ISO dates)
  - `config.ts` exports `GITHUB_LOGIN`, `TIMEZONE = "Asia/Kuala_Lumpur"`, `PALETTE`, `SCENE = { footprint: 0.8, pitch: 1, padding: 1, plinth: 0.6, minHeight: 0.15, maxHeight: 6 }`, `PRINT = { maxX: 180, maxY: 40, maxZ: 40, plinthMm: 3, minTowerMm: 0.6 }`, `POSTER = { width: 2400, height: 3000 }`

- [ ] **Step 1: Scaffold.** Next.js 16 + TS + Tailwind v4 (as in Studio Kilat), add `gsap @gsap/react three @react-three/fiber @react-three/drei server-only`, dev `vitest jsdom @testing-library/react @vitejs/plugin-react @types/three vitest-canvas-mock`. Scripts: `"test": "vitest run"`.
- [ ] **Step 2: Write failing tests** in `tests/lib/skyline/dates.test.ts`:

```ts
test("formatDay does not shift days across timezones", () => {
  process.env.TZ = "America/Los_Angeles";
  expect(formatDay("2026-10-14")).toBe("Tue 14 Oct");
  expect(formatDay("2026-01-01")).toBe("Thu 1 Jan");
});
test("todayIn uses the given timezone", () => {
  const now = new Date("2026-12-07T17:30:00Z"); // 01:30 on 8 Dec in KL
  expect(todayIn("Asia/Kuala_Lumpur", now)).toBe("2026-12-08");
  expect(todayIn("UTC", now)).toBe("2026-12-07");
});
test("weekdayName and isAfter", () => {
  expect(weekdayName(0)).toBe("Sunday");
  expect(isAfter("2026-12-09", "2026-12-08")).toBe(true);
  expect(isAfter("2026-12-08", "2026-12-08")).toBe(false);
});
```
- [ ] **Step 3: Run** `npm test -- dates`. Expected: FAIL (module not found).
- [ ] **Step 4: Implement** `dates.ts`. `formatDay` parses the string parts and uses `Date.UTC` with `timeZone: "UTC"` in `Intl.DateTimeFormat`; `todayIn` uses `Intl.DateTimeFormat("en-CA", { timeZone })`.
- [ ] **Step 5: Run** `npm test -- dates`. Expected: PASS. Also run `npm run build`. Expected: success.
- [ ] **Step 6: Commit** `feat: scaffold project, config and date helpers`.

---

### Task 2: GitHub data layer

**Files:**
- Create: `src/lib/github/query.ts`, `src/lib/github/errors.ts`, `src/lib/github/parse.ts`, `src/lib/github/client.ts`, `src/lib/skyline/languages.ts`
- Test: `tests/lib/github/parse.test.ts`, `tests/lib/github/client.test.ts`, `tests/lib/skyline/languages.test.ts`, fixture `tests/fixtures/calendar-2026.json` (trimmed real response shape: weeks → contributionDays {date, contributionCount, weekday})

**Interfaces:**
- Consumes: `Day`, `YearData`, `Profile`, `isAfter` (Task 1)
- Produces:
  - `class SkylineError extends Error { code: "NO_TOKEN" | "BAD_TOKEN" | "RATE_LIMITED" | "NOT_FOUND" | "UPSTREAM" }`
  - `parseCalendar(raw: CalendarResponse, year: number, today: string): YearData`
  - `fetchYear(login: string, year: number, today: string): Promise<YearData>`
  - `fetchProfile(login: string): Promise<Profile>` (languages via `languageShares`)
  - `languageShares(repos: { primaryLanguage: { name: string; color: string | null } | null }[]): LanguageShare[]`: top 5 by repo count, shares of all repos with a language, colour fallback `#999999`
- Query: `contributionsCollection(from: "${year}-01-01T00:00:00Z", to: "${year}-12-31T23:59:59Z") { contributionYears contributionCalendar { totalContributions weeks { contributionDays { date contributionCount weekday } } } }`; profile query: `user(login) { login name avatarUrl repositories(first: 100, ownerAffiliations: OWNER, isFork: false) { nodes { primaryLanguage { name color } } } }`

- [ ] **Step 1: Write failing tests** (`parse.test.ts`):

```ts
test("keeps weekday rows and week columns from the calendar", () => {
  const y = parseCalendar(fixture, 2026, "2026-12-08");
  const jan1 = y.days.find(d => d.date === "2026-01-01")!;
  expect(jan1).toMatchObject({ weekday: 4, week: 0 }); // Thursday, first column
});
test("drops days after today and outside the year", () => {
  const y = parseCalendar(fixture, 2026, "2026-12-08");
  expect(y.days.some(d => d.date > "2026-12-08")).toBe(false);
  expect(y.days.every(d => d.date.startsWith("2026-"))).toBe(true);
});
test("total equals the sum of kept days, years sorted ascending", () => {
  const y = parseCalendar(fixture, 2026, "2026-12-08");
  expect(y.total).toBe(y.days.reduce((s, d) => s + d.count, 0));
  expect(y.years).toEqual([...y.years].sort((a, b) => a - b));
});
```
and (`client.test.ts`, `fetch` mocked with `vi.stubGlobal`):

```ts
test("missing token → NO_TOKEN without calling fetch", async () => {
  delete process.env.GITHUB_TOKEN;
  await expect(fetchYear("ruzzidanali", 2026, "2026-12-08")).rejects.toMatchObject({ code: "NO_TOKEN" });
  expect(fetch).not.toHaveBeenCalled();
});
test.each([[401, "BAD_TOKEN"], [403, "RATE_LIMITED"], [502, "UPSTREAM"]])("HTTP %i → %s", ...);
test("GraphQL user null → NOT_FOUND", ...);
test("languageShares: top 5, sums to ≤ 1, colour fallback", ...);
test("sends bearer token and revalidate 3600", async () => {
  // assert fetch called with headers.Authorization === "bearer t" and init.next.revalidate === 3600
});
```
- [ ] **Step 2: Run** `npm test -- github`. Expected: FAIL.
- [ ] **Step 3: Implement** `parse.ts`, `client.ts`, `errors.ts` and `languages.ts`. Week column = index of the week in `weeks` after filtering to the year (recompute so the first kept week is 0). `client.ts` starts with `import "server-only"`.
- [ ] **Step 4: Run** `npm test -- github`. Expected: PASS.
- [ ] **Step 5: Commit** `feat: GitHub calendar client and parser`.

---

### Task 3: Stats and height scale

**Files:**
- Create: `src/lib/skyline/stats.ts`, `src/lib/skyline/heights.ts`
- Test: `tests/lib/skyline/stats.test.ts`, `heights.test.ts`

**Interfaces:**
- Consumes: `YearData`, `Day`, `Stats`, `weekdayName`, `SCENE`
- Produces:
  - `computeStats(year: YearData, today: string): Stats`: `currentStreak` only when `year.year` is today's year, counting back from today (or yesterday if today is 0); `bestDay` = max count, earliest on ties; `busiestWeekday` = weekday with the highest total, `null` if total is 0.
  - `scaleMax(days: Day[]): number`: 95th percentile of non-zero counts, minimum 1.
  - `heightFor(count: number, max: number): number`: `count === 0 ? SCENE.minHeight : 0.4 + (SCENE.maxHeight - 0.4) * Math.sqrt(Math.min(count, max) / max)`

- [ ] **Step 1: Write failing tests**:

```ts
test("empty year: zeros, nulls, no NaN", () => {
  const s = computeStats(emptyYear(2024), "2026-12-08");
  expect(s).toEqual({ total: 0, activeDays: 0, longestStreak: 0, currentStreak: null, bestDay: null, busiestWeekday: null });
  expect(scaleMax(emptyYear(2024).days)).toBe(1);
  expect(heightFor(0, 1)).toBe(0.15);
});
test("longest and current streak", () => { /* fixture: 3-day run, gap, 5-day run ending yesterday, today 0 */
  expect(s.longestStreak).toBe(5); expect(s.currentStreak).toBe(5);
});
test("one outlier day does not flatten the city", () => {
  const days = [...Array(200)].map((_, i) => day(i, 4)).concat(day(200, 300));
  const max = scaleMax(days);
  expect(max).toBeLessThan(10);
  expect(heightFor(4, max)).toBeGreaterThan(SCENE.maxHeight * 0.6);
  expect(heightFor(300, max)).toBe(SCENE.maxHeight);
});
```
- [ ] **Step 2: Run** `npm test -- skyline`. Expected: FAIL.
- [ ] **Step 3: Implement** both modules.
- [ ] **Step 4: Run** `npm test -- skyline`. Expected: PASS.
- [ ] **Step 5: Commit** `feat: stats and height scale`.

---

### Task 4: Route handler, page data and error panel

**Files:**
- Create: `src/app/api/skyline/route.ts`, `src/components/ui/ErrorPanel.tsx`
- Modify: `src/app/page.tsx` (server: `todayIn(TIMEZONE)`, `fetchYear(GITHUB_LOGIN, currentYear, today)`, `fetchProfile`; renders `<Skyline initial={...} profile={...} today={today} />` or `<ErrorPanel code=... />`)
- Test: `tests/app/route.test.ts`, `tests/components/ErrorPanel.test.tsx`

**Interfaces:**
- Consumes: `fetchYear`, `fetchProfile`, `SkylineError`, `todayIn`
- Produces:
  - `GET /api/skyline?year=YYYY` → `200 YearData` with `Cache-Control: s-maxage=3600, stale-while-revalidate=86400`; `400 { error: "BAD_YEAR" }` for a non-integer year or one before 2008 or after today's year; `SkylineError` → `{ error: code }` with 500 (`NO_TOKEN`, `BAD_TOKEN`), 429 (`RATE_LIMITED`), 404 (`NOT_FOUND`) or 502 (`UPSTREAM`).
  - `<ErrorPanel code: SkylineError["code"] | "BAD_YEAR"; onRetry?: () => void />` with copy: `NO_TOKEN`/`BAD_TOKEN` → "The city is closed for maintenance."; `RATE_LIMITED` → "Too many visitors. Try again in a minute."; others → "Couldn't reach GitHub right now."

- [ ] **Step 1: Write failing tests:** route returns 400 for `year=abc` and `year=2099`; maps each `SkylineError` code to the status above (mock `fetchYear`); success sets the cache header. ErrorPanel renders the right copy and calls `onRetry` on button click.
- [ ] **Step 2: Run** `npm test -- route ErrorPanel`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** the tests. Expected: PASS. Run `npm run build`, then `grep -r GITHUB_TOKEN .next/static`. Expected: no matches.
- [ ] **Step 5: Commit** `feat: skyline API route and error states`.

---

### Task 5: The architect's model scene (towers, plinth, light, rise)

**Files:**
- Create: `src/lib/skyline/layout.ts`, `src/components/scene/SkylineScene.tsx`, `src/components/scene/City.tsx`, `src/components/Skyline.tsx`, `src/components/ui/FlatGraph.tsx`
- Test: `tests/lib/skyline/layout.test.ts`, `tests/components/FlatGraph.test.tsx`

**Interfaces:**
- Consumes: `YearData`, `heightFor`, `scaleMax`, `SCENE`, `PALETTE`
- Produces:
  - `type TowerSlot = { key: string /*"w-d"*/; x: number; z: number; height: number; day: Day }`
  - `layoutCity(year: YearData): { slots: TowerSlot[]; width: number; depth: number }`: grid centred on the origin, x by week, z by weekday (Sunday at the back), `width = weeks * pitch + 2 * padding`, `depth = 7 * pitch + 2 * padding`
  - `<City year={YearData} mode="studio"|"night" onHover={(day: Day | null) => void} />` with one `InstancedMesh` of `BoxGeometry(footprint, 1, footprint)` scaled on y to `height`, bottom on the plinth top
  - `<SkylineScene>`: Canvas with `shadows`, `preserveDrawingBuffer: true`, `dpr=[1, 2]`; camera fov 30; studio light = warm directional key `#FFF4E5` with a soft shadow map (`radius` 6, 2048 px) plus a hemisphere fill; `OrbitControls` with `maxPolarAngle = Math.PI * 0.45`, `minDistance 12`, `maxDistance 60`, `enablePan false`
  - `<Skyline initial profile today />` (client root; later tasks add panels)

- [ ] **Step 1: Write failing tests:**

```ts
test("one slot per kept day, centred grid", () => {
  const { slots, width, depth } = layoutCity(year2026);
  expect(slots).toHaveLength(year2026.days.length);
  expect(width).toBe(year2026.weeks + 2); expect(depth).toBe(9);
  const xs = slots.map(s => s.x); expect(Math.min(...xs) + Math.max(...xs)).toBeCloseTo(0);
});
test("empty year gives stub heights, no NaN", () => {
  expect(layoutCity(emptyYear(2024)).slots.every(s => s.height === 0.15)).toBe(true);
});
test("FlatGraph renders 7 rows and the total", ...);
```
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.** Rise animation: GSAP tweens an array of current heights from 0 to target, staggered by week (`stagger: { each: 0.012, from: "start" }`), writing instance matrices in `onUpdate`, plus a camera dolly from `[0, 40, 55]` to `[0, 14, 30]`. When `matchMedia("(prefers-reduced-motion: reduce)")` matches, set final values with no tween. Detect WebGL as in Studio Kilat's SceneLoader and render `FlatGraph` when it's missing. Load three via `next/dynamic` with `ssr: false`.
- [ ] **Step 4: Run** the tests, `npm run build`, then `npm run dev` and check by eye: white towers rise on a light plinth, shadows are soft, there's no z-fighting and orbit limits hold.
- [ ] **Step 5: Commit** `feat: 3D architect's-model city with rise animation`.

---

### Task 6: Hover, tooltip and year morphing

**Files:**
- Create: `src/components/ui/Tooltip.tsx`, `src/components/ui/YearTimeline.tsx`
- Modify: `src/lib/skyline/layout.ts` (add `morphTargets`), `src/components/scene/City.tsx`, `src/components/Skyline.tsx`
- Test: `tests/lib/skyline/morph.test.ts`, `tests/components/YearTimeline.test.tsx`

**Interfaces:**
- Consumes: `layoutCity`, `TowerSlot`, `formatDay`, `/api/skyline`
- Produces:
  - `morphTargets(prev: TowerSlot[], next: TowerSlot[]): { key: string; from: number; to: number; x: number; z: number; day: Day | null }[]`: union by `key`; missing on one side → height 0 (it grows from or sinks into the plinth)
  - `<YearTimeline years={number[]} value={number} loading={boolean} onChange={(y: number) => void} />`
  - `<Tooltip day={Day | null} />` text: `${formatDay(day.date)} · ${count} contribution(s)` (singular for 1)

- [ ] **Step 1: Write failing tests:** `morphTargets` keeps a key present in both with from/to heights; a key only in `next` has `from 0`; a key only in `prev` has `to 0` and `day null`. YearTimeline marks the current year `aria-pressed`, calls `onChange` with the clicked year and disables buttons while `loading`. Tooltip shows "1 contribution" and "2 contributions".
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.** Hovering raycasts the instanced mesh (`event.instanceId` → slot), and the hovered building tints `#FFFFFF` with a faint outline. A year change fetches `/api/skyline?year=`, keeping the old city visible until data arrives (then the morph tween runs for 1.1 s, `expo.inOut`). On error, show `ErrorPanel` with a retry and leave the city unchanged. The total counts up with GSAP.
- [ ] **Step 4: Run** the tests and check by eye: switching years morphs smoothly with no flash, and the tooltip follows the cursor.
- [ ] **Step 5: Commit** `feat: hover tooltip and year morphing`.

---

### Task 7: Stats panel and Studio/Night mode

**Files:**
- Create: `src/components/ui/StatsPanel.tsx`, `src/components/ui/ModeToggle.tsx`, `src/components/scene/nightMaterial.ts`
- Modify: `src/components/scene/City.tsx`, `src/components/scene/SkylineScene.tsx`, `src/components/Skyline.tsx`
- Test: `tests/components/StatsPanel.test.tsx`

**Interfaces:**
- Consumes: `computeStats`, `Stats`, `Profile.languages`, `PALETTE`
- Produces:
  - `<StatsPanel stats={Stats} languages={LanguageShare[]} year={number} />`: rows Total, Active days, Longest streak, Current streak (hidden when `null`), Best day (`formatDay` · count), Busiest day; language bar plus legend; numbers count up on change
  - `<ModeToggle value={"studio"|"night"} onChange />`
  - `applyNightWindows(material: MeshStandardMaterial, uniforms: { uNight: { value: number }, uSeed: { value: number } }): void`: `onBeforeCompile` adds a window grid on the side faces; the lit window probability scales with an instanced attribute `aActivity` (0..1, `count / max`); colour `#FFD58A`; mixed by `uNight` (tweened 0↔1 over 0.8 s)

- [ ] **Step 1: Write failing tests:** StatsPanel hides "Current streak" when `currentStreak` is null, shows "Best day Tue 14 Oct · 23", and renders 5 language swatches when given 5.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.** Night mode tweens the background to `#14161A`, dims the key light to 0.15 and fades in a cool moonlight fill, and sets `uNight` to 1.
- [ ] **Step 4: Run** the tests and check by eye: busier days have more lit windows, zero-day stubs stay dark, and the toggle is smooth.
- [ ] **Step 5: Commit** `feat: stats panel and night mode`.

---

### Task 8: Poster PNG and STL export

**Files:**
- Create: `src/lib/export/poster.ts`, `src/lib/export/stl.ts`, `src/components/ui/ExportMenu.tsx`
- Modify: `src/components/Skyline.tsx`
- Test: `tests/lib/export/stl.test.ts`, `tests/lib/export/poster.test.ts`

**Interfaces:**
- Consumes: `YearData`, `scaleMax`, `PRINT`, `POSTER`, the scene's `gl.domElement`
- Produces:
  - `buildPrintable(year: YearData): BufferGeometry`: merged geometry (plinth box + one box per day) in mm; footprint scaled so `weeks` columns fit `PRINT.maxX` minus a 6 mm margin; plinth `PRINT.plinthMm` thick; tower height `PRINT.minTowerMm` + `(PRINT.maxZ - plinthMm - minTowerMm) * sqrt(min(count, max) / max)`; zero days → `minTowerMm`
  - `toSTL(geo: BufferGeometry): Blob`: binary STL via `STLExporter` (`three/examples/jsm/exporters/STLExporter.js`)
  - `renderPoster(source: HTMLCanvasElement, meta: { login: string; year: number; total: number; mode: "studio"|"night" }): Promise<Blob>`: 2400 × 3000 PNG; scene image cover-fit into the top 78%, caption below (login, year in serif, "N contributions")
  - `<ExportMenu onPoster onStl busy />` file names `skyline-ruzzidanali-2026.png` and `.stl`

- [ ] **Step 1: Write failing tests:**

```ts
test("printable fits the print box and has a floor", () => {
  const geo = buildPrintable(year2026); geo.computeBoundingBox();
  const s = geo.boundingBox!.getSize(new Vector3());
  expect(s.x).toBeLessThanOrEqual(180); expect(s.y).toBeLessThanOrEqual(40); expect(s.z).toBeLessThanOrEqual(40);
  expect(geo.boundingBox!.min.z).toBeCloseTo(0);
});
test("empty year still prints a plinth with stubs", () => { /* bbox z ≈ plinthMm + minTowerMm */ });
test("toSTL returns a non-empty binary blob", ...);
test("renderPoster sizes the canvas 2400×3000", ...); // jsdom canvas stub via vitest-canvas-mock
```
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.** Merge with `mergeGeometries` from `three/examples/jsm/utils/BufferGeometryUtils.js`, with Z up for slicers.
- [ ] **Step 4: Run** the tests. Then check by hand: download both files, open the STL in a slicer or an online STL viewer, and check that the poster caption reads correctly in both modes.
- [ ] **Step 5: Commit** `feat: poster and STL export`.

---

### Task 9: Ambient city sound

**Files:**
- Create: `src/lib/sound/ambience.ts`, `src/components/ui/SoundToggle.tsx`
- Modify: `src/components/Skyline.tsx` (hovered day → `ambience.setLevel(levelFor(count, max))`; on no hover, the year's average)
- Test: `tests/lib/sound/ambience.test.ts`, `tests/components/SoundToggle.test.tsx`

**Interfaces:**
- Produces:
  - `levelFor(count: number, max: number): number`: `0.08` for 0, otherwise `0.08 + 0.92 * sqrt(min(count, max) / max)`
  - `createAmbience(ctx: AudioContext): { start(level: number): void; setLevel(level: number): void; stop(): void }`: filtered brown noise (city hum, low-pass 300→1400 Hz by level) plus soft random "distant traffic" swells whose rate scales with level; master gain ramps over 0.6 s and is capped at 0.18
  - `<SoundToggle on={boolean} onToggle />`: creates the `AudioContext` lazily inside the click handler only

- [ ] **Step 1: Write failing tests:** `levelFor(0, 10) === 0.08`, `levelFor(10, 10) === 1`, monotonic; `levelFor(500, 10) === 1`. SoundToggle does not construct `AudioContext` on render (spy on `globalThis.AudioContext`), constructs it once on the first click, and is `aria-pressed="false"` by default.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** the tests and check by ear: off on load, gentle, busier when hovering big days, and it stops cleanly.
- [ ] **Step 5: Commit** `feat: ambient city sound`.

---

### Task 10: Social image, polish and deploy

**Files:**
- Create: `src/app/opengraph-image.tsx`, `README.md`
- Modify: `src/app/layout.tsx` (metadata: title "GitHub Skyline · ruzzidanali", description), `src/components/Skyline.tsx` (loading state before the canvas is ready: plinth silhouette and the counter)
- Test: `tests/app/og.test.ts` (calls the image handler with mocked `fetchYear`, expects a 1200 × 630 PNG response)

**Interfaces:**
- Consumes: `fetchYear`, `layoutCity`, `PALETTE`
- Produces: `/opengraph-image` showing a flat isometric bar city drawn with divs plus "ruzzidanali · 2026 · N contributions"; it falls back to a plain title card if GitHub fails

- [ ] **Step 1: Write failing test** for the OG handler (status 200, `content-type: image/png`, and it still returns 200 when `fetchYear` throws).
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement**, and write the README (what it is, the stack, setup with `GITHUB_TOKEN`, scripts, the architecture diagram from this plan).
- [ ] **Step 4: Verify:** `npm test` (all pass), `npm run build` (success), then by hand: Lighthouse performance ≥ 80 on mobile, the WebGL-off fallback (Chrome flag) shows FlatGraph, and reduced motion skips the tweens.
- [ ] **Step 5: Deploy.** Create the GitHub repo `ruzzidanali/github-skyline`, push, and create the Vercel project. Add the `GITHUB_TOKEN` env var (fine-grained token with public read-only access, Production + Preview) and deploy to production. Smoke test: the live page loads, switching years works and `/api/skyline?year=2025` returns JSON.
- [ ] **Step 6: Commit** `feat: social image, readme and deploy`, and add the project card to ruzzidan-portfolio as was done for Studio Kilat.
