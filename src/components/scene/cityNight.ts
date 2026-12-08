import * as THREE from "three";

export type GlowUniforms = { uNight: { value: number } };

export const createGlowUniforms = (): GlowUniforms => ({ uNight: { value: 0 } });

/**
 * Night lighting for the city, faded in by `uNight`:
 * - `windows`: anything blue-ish in the surface colour (Kenney window panes, glass in the
 *   code-made buildings) glows warm, about two windows in three, picked per spot so the
 *   pattern looks lived-in.
 * - `facade`: the whole surface glows faintly in its own colour (floodlit landmarks).
 */
export function applyCityGlow(material: THREE.MeshStandardMaterial, uniforms: GlowUniforms, opts: { windows: number; facade: number }) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uNight = uniforms.uNight;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vCityPos;")
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n#ifdef USE_INSTANCING\nvCityPos = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;\n#else\nvCityPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\n#endif",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float uNight;\nvarying vec3 vCityPos;")
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        vec3 base = diffuseColor.rgb;
        float blue = smoothstep(0.04, 0.14, base.b - max(base.r, base.g)) * step(0.25, base.b);
        vec3 cell = floor(vCityPos * vec3(6.0, 5.0, 6.0));
        float r = fract(sin(dot(cell, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
        float lit = step(r, 0.66);
        totalEmissiveRadiance += vec3(1.0, 0.82, 0.5) * blue * lit * uNight * ${opts.windows.toFixed(2)};
        totalEmissiveRadiance += base * uNight * ${opts.facade.toFixed(2)};`,
      );
  };
  material.customProgramCacheKey = () => `city-glow-${opts.windows}-${opts.facade}`;
  material.needsUpdate = true;
}
