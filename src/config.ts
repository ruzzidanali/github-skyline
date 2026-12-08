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
