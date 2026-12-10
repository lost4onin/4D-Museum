import * as THREE from 'three';
import { FLOOR_CLIP } from '../materials';

/**
 * Polished white marble with subtle grey-blue veins. The veins follow the column's own coordinates (offset per column
 * by its place on the road), so every column differs and the veins don't slide while it rises. The baked AO comes in
 * as vertex colours.
 */
const VEIN_GLSL = /* glsl */ `
float mHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float mNoise(vec3 x) {
  vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(mHash(i), mHash(i + vec3(1,0,0)), f.x), mix(mHash(i + vec3(0,1,0)), mHash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(mHash(i + vec3(0,0,1)), mHash(i + vec3(1,0,1)), f.x), mix(mHash(i + vec3(0,1,1)), mHash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float mFbm(vec3 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * mNoise(p); p *= 2.03; a *= 0.5; } return s; }
`;

export function marbleMaterial(): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({
    color: '#EEE7DA',
    roughness: 0.3,
    metalness: 0,
    vertexColors: true,
    clippingPlanes: FLOOR_CLIP,
    dithering: true,
  });
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vMarble;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
vMarble = position;
#ifdef USE_INSTANCING
vMarble += vec3(instanceMatrix[3].x, 0.0, instanceMatrix[3].z) * 0.37;
#endif`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vMarble;\n${VEIN_GLSL}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
{
  vec3 p = vMarble * vec3(2.2, 1.1, 2.2);
  float cloud = mFbm(p * 1.3);
  float w = abs(sin((vMarble.y * 1.7 + vMarble.x * 2.3 + vMarble.z * 1.9 + cloud * 3.2) * 3.4));
  float vein = pow(1.0 - w, 22.0) * 0.55 + pow(1.0 - w, 5.0) * 0.1;
  vec3 veinTint = vec3(0.70, 0.73, 0.80);
  diffuseColor.rgb *= mix(vec3(1.0), veinTint, clamp(vein, 0.0, 1.0)) * (0.97 + 0.05 * cloud);
}`,
      );
  };
  m.customProgramCacheKey = () => 'musee-marble-v1';
  return m;
}
