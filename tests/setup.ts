// Canvas API for jsdom (poster export tests); no-op in the node environment.
if (typeof window !== "undefined") {
  await import("vitest-canvas-mock");
}
export {};
