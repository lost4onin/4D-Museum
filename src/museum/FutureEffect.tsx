'use client';

import { useMemo } from 'react';
import * as THREE from 'three';
import { seeded } from '@/lib/random';
import { lookUniforms } from './materials';

const FLAKES = 14;
const LOOP = 4.5;

const vertex = /* glsl */ `
uniform float uTime; uniform float uScale; uniform float uMotion;
attribute vec3 seed;
varying float vLife;
void main() {
  float t = uTime * uMotion;
  float life = fract((t + seed.z) / ${LOOP.toFixed(1)});
  vLife = life;
  vec3 p = position;
  p.x += sin(life * 6.2831 + seed.z * 3.0) * 0.035;
  p.y += life * 0.5;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = uScale * (0.6 + 0.4 * seed.x) / -mv.z;
}`;

const fragment = /* glsl */ `
varying float vLife;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float d = dot(c, c) * 4.0;
  float soft = exp(-d * 3.0) * (1.0 - smoothstep(0.85, 1.0, d));
  float fade = smoothstep(0.0, 0.15, vLife) * (1.0 - smoothstep(0.55, 1.0, vLife));
  gl_FragColor = vec4(vec3(0.62, 0.85, 0.93) * soft * fade * 0.9, 1.0);
}`;

/** Builds the flakes of one future item: starting points spread over its silhouette, each with its own phase. */
export function flakeGeometry(height: number, seed: number): THREE.BufferGeometry {
  const rnd = seeded(seed);
  const pos = new Float32Array(FLAKES * 3);
  const seeds = new Float32Array(FLAKES * 3);
  for (let i = 0; i < FLAKES; i++) {
    pos.set([(rnd() - 0.5) * 0.9, height * (0.3 + rnd() * 0.65), (rnd() - 0.5) * 0.4], i * 3);
    seeds.set([rnd(), rnd(), rnd() * LOOP], i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('seed', new THREE.BufferAttribute(seeds, 3));
  return g;
}

/**
 * "Souvenir du futur": a few soft ice flakes drift up off the item and fade, animated on the GPU (no buffer upload per
 * frame). The memory look itself is in the item's materials (see `asMemory`). Held still under reduced motion.
 */
export function FutureEffect({ height, seed, reduced }: Readonly<{ height: number; seed: number; reduced: boolean }>) {
  const geometry = useMemo(() => flakeGeometry(height, seed), [height, seed]);
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: vertex,
        fragmentShader: fragment,
        uniforms: { uTime: lookUniforms.uTime, uScale: { value: 46 }, uMotion: { value: reduced ? 0 : 1 } },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      }),
    [reduced],
  );
  return <points name="future-flakes" geometry={geometry} material={material} frustumCulled={false} />;
}
