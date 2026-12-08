import { CITY } from "@/config";
import type { Density, Rect } from "./generate";
import { closedSpline, KLIA_LINES, type PathData, type Pt } from "./paths";
import type { KitName } from "./kit";

/**
 * The southern outskirts, beyond the far edge of the city: KLIA on the left, the Sepang circuit
 * on the right, and a highway loop linking them to the city's outer street.
 */
export const ZONE = { top: -78, bottom: -122, klia: { x0: -80, x1: -10 }, sepang: { x0: 15, x1: 75 } } as const;
export const HIGHWAY_BOTTOM = -75;
export const HIGHWAY_HX = 44;

export type Gate = { x: number; z: number; rotY: number };

export type Outskirts = {
  /** Highway carriageways not already drawn as city streets. */
  roads: Rect[];
  markings: Rect[];
  /** Grass under both venues. */
  fields: Rect[];
  klia: {
    runway: Rect;
    taxiway: Rect;
    links: Rect[];
    apron: Rect;
    terminal: { x: number; z: number; w: number; d: number };
    satellite: { x: number; z: number };
    tower: { x: number; z: number };
    /** Elevated aerotrain line from the main terminal to the satellite. */
    train: Rect;
    gates: Gate[];
    runwayLights: { x: number; z: number }[];
  };
  sepang: {
    line: PathData;
    width: number;
    grandstand: { x: number; z: number; w: number; d: number };
    pits: { x: number; z: number; w: number };
  };
};

/**
 * The Sepang racing line, traced from a satellite photo of the circuit (image pixels, x east,
 * y south), in race order: the main straight heading west, the turn 1–2 hairpins, the long turn 3,
 * turn 4, the turn 5–6 esses, turns 7–8, the turn 9 hairpin, turns 10–13 through the southern loop,
 * turn 14, the back straight heading east, and the turn 15 hairpin round the end of the grandstand.
 */
const SEPANG_TRACE: Pt[] = [
  [330, 136], [250, 136], [170, 137], [160, 137], [150, 139], [143, 134], [146, 127], [155, 124], [164, 118], [166, 100], [166, 80], [170, 64],
  [176, 57], [190, 52], [210, 47], [235, 41], [258, 36], [267, 35],
  [271, 40], [268, 55], [266, 70], [268, 88], [273, 100], [280, 107],
  [292, 108], [305, 107], [313, 98], [320, 85], [330, 76], [342, 74],
  [352, 78], [360, 88], [363, 100], [365, 112], [370, 125],
  [378, 138], [388, 150], [394, 160], [390, 167], [378, 168], [362, 166], [330, 166], [306, 170],
  [306, 176], [308, 200], [302, 230], [290, 244], [270, 240], [260, 226], [250, 210], [236, 194],
  [222, 186], [205, 188], [195, 195], [180, 203], [160, 198], [150, 185], [155, 172], [170, 164], [190, 158],
  [250, 156], [330, 154],
  [338, 152], [345, 146], [343, 139], [335, 136],
];
/** Photo pixels → scene units: 0.2 units per pixel, north away from the city. */
const SEPANG_SCALE = 0.2;
export const sepangPoint = ([px, py]: Pt): Pt => [ZONE.sepang.x0 + 4.9 + (px - 143) * SEPANG_SCALE, ZONE.top - 1.1 - (244 - py) * SEPANG_SCALE];

/** The city's outer street at the back (−z), where the highway leaves. */
export const cityEdge = (density: Density) => -CITY.extent[density].z;

export function planOutskirts(density: Density): Outskirts {
  const edge = cityEdge(density);
  const road = 3.2;
  const roads: Rect[] = [];
  const markings: Rect[] = [];
  // Two sides down from the city, and the long road along the zone.
  for (const x of [-HIGHWAY_HX, HIGHWAY_HX]) roads.push({ x, z: (edge + HIGHWAY_BOTTOM) / 2, w: road, d: edge - HIGHWAY_BOTTOM + road });
  roads.push({ x: 0, z: HIGHWAY_BOTTOM, w: 2 * HIGHWAY_HX + road, d: road });
  for (let x = -HIGHWAY_HX + 2; x < HIGHWAY_HX - 2; x += 2.2) markings.push({ x, z: HIGHWAY_BOTTOM, w: 1.1, d: 0.12 });
  for (const sx of [-HIGHWAY_HX, HIGHWAY_HX]) for (let z = HIGHWAY_BOTTOM + 2; z < edge - 2; z += 2.2) markings.push({ x: sx, z, w: 0.12, d: 1.1 });

  const { runwayZ, taxiZ, runwayStart, runwayEnd } = KLIA_LINES;
  const runway: Rect = { x: (runwayStart + runwayEnd) / 2, z: runwayZ, w: runwayEnd - runwayStart + 4, d: 2.6 };
  const taxiway: Rect = { x: (runwayStart + runwayEnd) / 2, z: taxiZ, w: runwayEnd - runwayStart, d: 1.4 };
  const links: Rect[] = [runwayStart + 2, -52, runwayEnd - 16].map((x) => ({ x, z: (runwayZ + taxiZ) / 2, w: 1.4, d: Math.abs(runwayZ - taxiZ) }));
  const apron: Rect = { x: -45, z: -97.5, w: 40, d: 15 };
  const satellite = { x: -45, z: -98 };
  const gates: Gate[] = [];
  // Planes nose-in at the satellite's four arms.
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
    gates.push({ x: satellite.x + dx * 6.2, z: satellite.z + dz * 3.6, rotY: Math.atan2(-dx, -dz) });
  }
  gates.push({ x: satellite.x - 13, z: satellite.z, rotY: Math.PI / 2 }, { x: satellite.x + 13, z: satellite.z, rotY: -Math.PI / 2 });
  const runwayLights: { x: number; z: number }[] = [];
  for (let x = runwayStart - 1; x <= runwayEnd + 1; x += 3) runwayLights.push({ x, z: runwayZ - 1.4 }, { x, z: runwayZ + 1.4 });

  const line = closedSpline(SEPANG_TRACE.map(sepangPoint), 6);
  // The grandstand sits between the straights; the pits line the main straight on the north side.
  const [gx0, gz] = sepangPoint([213, 145.5]);
  const [gx1] = sepangPoint([336, 145.5]);
  const [px, pz] = sepangPoint([248, 127.5]);
  return {
    roads,
    markings,
    fields: [
      { x: (ZONE.klia.x0 + ZONE.klia.x1) / 2, z: (ZONE.top + ZONE.bottom) / 2, w: ZONE.klia.x1 - ZONE.klia.x0, d: ZONE.top - ZONE.bottom },
      { x: (ZONE.sepang.x0 + ZONE.sepang.x1) / 2, z: (ZONE.top + ZONE.bottom) / 2, w: ZONE.sepang.x1 - ZONE.sepang.x0, d: ZONE.top - ZONE.bottom },
    ],
    klia: {
      runway,
      taxiway,
      links,
      apron,
      terminal: { x: -45, z: -84.5, w: 18, d: 7 },
      satellite,
      tower: { x: -20, z: -92 },
      train: { x: -45, z: (-84.5 + -98) / 2, w: 0.5, d: 7.5 },
      gates,
      runwayLights,
    },
    sepang: {
      line,
      width: 1.5,
      grandstand: { x: (gx0 + gx1) / 2, z: gz, w: gx1 - gx0, d: 2.2 },
      pits: { x: px, z: pz, w: 16 },
    },
  };
}

/** Race cars on the Sepang line: two of each kit F1 model, evenly spaced. */
export const RACE_CARS: { model: KitName; offset: number }[] = [
  { model: "race", offset: 0 },
  { model: "race-future", offset: 0.25 },
  { model: "race", offset: 0.5 },
  { model: "race-future", offset: 0.75 },
];
export const RACE_SPEED = 9;
