/** The one GitHub account this site shows (any-username search can come later). */
export const GITHUB_LOGIN = "ruzzidanali";

/** "Today" is decided in this timezone, so future days are never built. */
export const TIMEZONE = "Asia/Kuala_Lumpur";

export const PALETTE = {
  background: "#E9E6E0",
  plinth: "#EDEAE4",
  building: "#F7F5F0",
  stub: "#E2DED6",
  nightBackground: "#14161A",
  windowLight: "#FFD58A",
} as const;

/** Scene units: 1 = one grid step. */
export const SCENE = { footprint: 0.8, pitch: 1, padding: 1, plinth: 0.6, minHeight: 0.15, maxHeight: 6 } as const;

/** 3D-print export, in millimetres. */
export const PRINT = { maxX: 180, maxY: 40, maxZ: 40, plinthMm: 3, minTowerMm: 0.6 } as const;

export const POSTER = { width: 2400, height: 3000 } as const;

/**
 * The city around the board. Scenery only: nothing here comes from GitHub.
 * Positions are fixed for a 54-week board, so switching years never moves the city.
 */
export const CITY = {
  seed: 20270703,
  board: { width: 56, depth: 9 },
  road: 3,
  pavement: 0.6,
  nearCap: 3,
  /** Kit towers stay under the landmarks, which stay under the board. */
  maxHeight: 3.5,
  cars: { full: 40, lite: 16 },
  extent: { full: { x: 83, z: 59.5 }, lite: { x: 57, z: 33.5 } },
} as const;

export const CITY_PALETTE = {
  // Code-made buildings (school, mall, mosque, hospital) and landmark podiums.
  facades: ["#D9825B", "#9FD3B9", "#F2D27A", "#8EC3E6", "#F08C7E", "#A9C29A", "#F1E6CF", "#C9A7D8"],
  roofs: ["#8C4B3A", "#5E7F73", "#B5893C", "#4F6D8A", "#A2524A", "#6B7F5E"],
  cars: ["#E4513F", "#2F6FB3", "#F3C443", "#3FA27A", "#FFFFFF", "#22252A", "#F28A3A", "#7FB7E0"],
  ground: "#CFCABF",
  road: "#5A5F66",
  marking: "#F4F1E8",
  pavement: "#D9D4CA",
  grass: "#8DBF6A",
  carpark: "#8E9298",
  trunk: "#7A5A42",
  leaves: ["#5E9E4E", "#79B45A", "#4C8A49"],
  lamp: "#FFD58A",
} as const;
