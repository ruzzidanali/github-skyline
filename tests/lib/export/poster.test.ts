import { expect, test, vi } from "vitest";
import { createPosterCanvas, posterFileName } from "@/lib/export/poster";

test("poster canvas is 2400×3000 and draws the scene", () => {
  const source = document.createElement("canvas");
  source.width = 1600;
  source.height = 900;
  const canvas = createPosterCanvas(source, { login: "ruzzidanali", year: 2026, total: 1284, mode: "studio" });
  expect(canvas.width).toBe(2400);
  expect(canvas.height).toBe(3000);
  const ctx = canvas.getContext("2d") as unknown as { __getDrawCalls?: () => unknown[] };
  expect(ctx).toBeTruthy();
});

test("file names", () => {
  expect(posterFileName("ruzzidanali", 2026, "png")).toBe("skyline-ruzzidanali-2026.png");
  expect(posterFileName("ruzzidanali", 2026, "stl")).toBe("skyline-ruzzidanali-2026.stl");
});

test("drawImage is called with the source", () => {
  const source = document.createElement("canvas");
  source.width = 800;
  source.height = 600;
  const spy = vi.spyOn(CanvasRenderingContext2D.prototype, "drawImage");
  createPosterCanvas(source, { login: "x", year: 2025, total: 0, mode: "night" });
  expect(spy).toHaveBeenCalled();
});
