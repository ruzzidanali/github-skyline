import * as THREE from "three";
import { PALETTE } from "@/config";

export type NightUniforms = { uNight: { value: number }; uWindow: { value: THREE.Color } };

export const createNightUniforms = (): NightUniforms => ({
  uNight: { value: 0 },
  uWindow: { value: new THREE.Color(PALETTE.windowLight) },
});

/**
 * Adds a grid of windows to the side faces of each instanced building. Each
 * window is lit with probability tied to the instance's `aActivity` (0..1),
 * so busier days glow more. Faded in and out by `uNight`.
 */
export function applyNightWindows(material: THREE.MeshStandardMaterial, uniforms: NightUniforms): void {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nattribute float aActivity;\nvarying float vActivity;\nvarying vec3 vWorld;\nvarying vec3 vObjNormal;",
      )
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvActivity = aActivity;\nvObjNormal = normal;\n#ifdef USE_INSTANCING\nvWorld = (instanceMatrix * vec4(transformed, 1.0)).xyz;\n#else\nvWorld = transformed;\n#endif",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nuniform float uNight;\nuniform vec3 uWindow;\nvarying float vActivity;\nvarying vec3 vWorld;\nvarying vec3 vObjNormal;",
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        float side = 1.0 - step(0.5, abs(vObjNormal.y));
        vec2 g = vec2(abs(vObjNormal.x) > 0.5 ? vWorld.z : vWorld.x, vWorld.y);
        vec2 grid = g * vec2(5.0, 4.0);
        vec2 f = fract(grid);
        float pane = step(0.25, f.x) * step(f.x, 0.75) * step(0.3, f.y) * step(f.y, 0.78);
        vec2 cell = floor(grid) + floor(vWorld.xz * 1.37) * 17.0;
        float r = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
        float lit = step(r, vActivity * 0.85);
        float aboveGround = step(0.2, vWorld.y);
        totalEmissiveRadiance += uWindow * pane * lit * side * aboveGround * uNight * 1.8;`,
      );
  };
  material.needsUpdate = true;
}
