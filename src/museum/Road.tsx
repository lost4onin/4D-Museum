'use client';

import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { SCENE } from '@/lib/scene/config';
import { useStore, viewportStore } from '@/ui/stores';
import { GOLD_LEAF } from './materials';

const R = SCENE.road;
/** The road runs to the far plane; past the fog nothing more is seen. */
export const ROAD_FAR = SCENE.render.far;
const Y = SCENE.floorY;

const f = (n: number) => n.toFixed(4);

/**
 * The inlays, drawn in the road's own fragment shader from world x and road distance d: gold borders, inner lines,
 * guide dashes, crossbars every 3 m and diamonds every 6 m. Each is antialiased with `fwidth`, so it stays sharp and
 * never crawls at any distance, and the gold is inlaid metal (metalness and roughness follow the mask).
 */
export const ROAD_INLAY = /* glsl */ `
float roadLine(float dist, float halfWidth) {
  float fw = max(fwidth(dist), 1e-4);
  return (1.0 - smoothstep(halfWidth - fw, halfWidth + fw, dist)) * clamp(halfWidth * 2.0 / fw, 0.0, 1.0);
}
float roadShape(float q) {
  float fw = max(fwidth(q), 1e-4);
  return 1.0 - smoothstep(1.0 - fw, 1.0 + fw, q);
}
float roadGoldMask(float x, float d) {
  float ax = abs(x);
  float g = roadLine(abs(ax - uHW), ${f(R.outerLine)});
  g = max(g, roadLine(abs(ax - (uHW - ${f(R.innerOffset)})), ${f(R.innerLine)}));
  float dash = roadLine(abs(ax - ${f(R.guideX)}), 0.015) * roadLine(abs(mod(d - ${f(R.start)}, 0.6) - 0.09), 0.09);
  g = max(g, 0.55 * dash);
  float nearBar = mod(d + ${f(R.crossbarEvery / 2)}, ${f(R.crossbarEvery)}) - ${f(R.crossbarEvery / 2)};
  g = max(g, 0.5 * roadLine(abs(nearBar), 0.02) * step(ax, uHW - ${f(R.innerOffset)}) * step(${f(R.start + 1)}, d));
  float dd = mod(d + ${f(R.diamondEvery / 2)}, ${f(R.diamondEvery)}) - ${f(R.diamondEvery / 2)};
  float q = ax / 0.38 + abs(dd) / 0.55;
  float ring = roadShape(q) * (1.0 - roadShape(q / 0.86));
  float gem = roadShape(ax / 0.18 + abs(dd) / 0.28);
  g = max(g, max(ring, gem) * step(${f(R.diamondEvery - 1)}, d));
  return clamp(g, 0.0, 1.0);
}
`;

export function roadMaterial(hw: number): THREE.MeshStandardMaterial {
  const uniforms = {
    uHW: { value: hw },
    uNear: { value: new THREE.Color(R.near) },
    uFar: { value: new THREE.Color(R.far) },
    uGold: { value: new THREE.Color(GOLD_LEAF) },
  };
  const m = new THREE.MeshStandardMaterial({
    roughness: 0.2,
    metalness: 0.05,
    dithering: true,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  m.userData.uniforms = uniforms;
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vRoad;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRoad = vec2(position.x, -position.z);');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nvarying vec2 vRoad;\nuniform float uHW;\nuniform vec3 uNear;\nuniform vec3 uFar;\nuniform vec3 uGold;\n${ROAD_INLAY}`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
  float roadT = clamp((vRoad.y - ${f(R.start)}) / 45.0, 0.0, 1.0);
  vec3 crimson = mix(uNear, uFar, roadT);
  float vein = sin(vRoad.x * 2.1 + vRoad.y * 0.63 + 2.4 * sin(vRoad.y * 0.29 + vRoad.x * 1.3));
  crimson *= 1.0 + 0.16 * smoothstep(0.93, 1.0, abs(vein));
  float roadGold = roadGoldMask(vRoad.x, vRoad.y);
  diffuseColor.rgb = mix(crimson, uGold, roadGold);`,
      )
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.3, roadGold);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, 1.0, roadGold);');
  };
  m.customProgramCacheKey = () => 'road-inlay';
  return m;
}

/** One flat strip from the end of the mat to the far plane, as wide as the road and its borders. */
export function roadGeometry(hw: number): THREE.BufferGeometry {
  const len = ROAD_FAR - R.start;
  const g = new THREE.PlaneGeometry((hw + R.outerLine + 0.04) * 2, len, 1, 1);
  g.rotateX(-Math.PI / 2);
  g.translate(0, Y + 0.004, -(R.start + len / 2));
  return g;
}

/** The royal road: crimson polished marble with faint veins, and its gold inlays: one draw call. */
export function Road() {
  const { roadHW } = useStore(viewportStore);
  const geometry = useMemo(() => roadGeometry(roadHW), [roadHW]);
  const material = useMemo(() => roadMaterial(roadHW), [roadHW]);
  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );
  return <mesh name="road" geometry={geometry} material={material} />;
}
