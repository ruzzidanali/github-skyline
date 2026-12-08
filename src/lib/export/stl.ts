import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { STLExporter } from "three/examples/jsm/exporters/STLExporter.js";
import { PRINT, SCENE } from "@/config";
import { scaleMax } from "@/lib/skyline/heights";
import type { YearData } from "@/lib/skyline/types";

const MARGIN_MM = 6;

/**
 * The city as one printable mesh in millimetres, Z up (what slicers expect).
 * The plinth spans the whole year; every day is a box on top of it.
 */
export function buildPrintable(year: YearData): THREE.BufferGeometry {
  const units = year.weeks * SCENE.pitch + 2 * SCENE.padding;
  const mm = (PRINT.maxX - MARGIN_MM) / units; // mm per scene unit
  const width = units * mm;
  const depth = (7 * SCENE.pitch + 2 * SCENE.padding) * mm;
  const foot = SCENE.footprint * mm;
  const max = scaleMax(year.days);
  const room = PRINT.maxZ - PRINT.plinthMm - PRINT.minTowerMm;

  const parts: THREE.BufferGeometry[] = [];
  const plinth = new THREE.BoxGeometry(width, depth, PRINT.plinthMm);
  plinth.translate(0, 0, PRINT.plinthMm / 2);
  parts.push(plinth);

  for (const d of year.days) {
    const h = PRINT.minTowerMm + (d.count > 0 ? room * Math.sqrt(Math.min(d.count, max) / max) : 0);
    const box = new THREE.BoxGeometry(foot, foot, h);
    const x = (d.week - (year.weeks - 1) / 2) * SCENE.pitch * mm;
    const y = (3 - d.weekday) * SCENE.pitch * mm; // Sunday at the back (+y)
    box.translate(x, y, PRINT.plinthMm + h / 2);
    parts.push(box);
  }

  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  if (!merged) throw new Error("Could not build the printable model");
  return merged;
}

export function toSTL(geometry: THREE.BufferGeometry): Blob {
  const result = new STLExporter().parse(new THREE.Mesh(geometry), { binary: true }) as DataView;
  return new Blob([result.buffer as ArrayBuffer], { type: "model/stl" });
}
