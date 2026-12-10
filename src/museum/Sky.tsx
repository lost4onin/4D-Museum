'use client';

import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { SCENE } from '@/lib/scene/config';
import { dimColor } from './look/dim';

const skyVertex = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = position.xy * 0.5 + 0.5;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

/**
 * One full-screen pass draws the sky, the haze band and the sun glow, in screen space around the true horizon line.
 * Below the horizon it is the fog colour, and the haze reaches exactly that colour at the horizon, so the fogged floor
 * melts into the sky with no seam. Sizes are in pixels of a 900 px-tall screen, like the mockups.
 */
export const SKY_FRAGMENT = /* glsl */ `
uniform vec3 c0; uniform vec3 c1; uniform vec3 c2; uniform vec3 c3;
uniform vec3 uBelow; uniform vec3 uIce; uniform vec3 uWhite; uniform vec3 uSun;
uniform float uHorizon; uniform vec2 uRes; uniform float uStars;
varying vec2 vUv;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main() {
  float px = (vUv.y - uHorizon) * 900.0;
  vec3 col = uBelow;
  if (px > 0.0) {
    float t = 1.0 - clamp((vUv.y - uHorizon) / max(1.0 - uHorizon, 0.01), 0.0, 1.0);
    col = t < 0.55 ? mix(c0, c1, t / 0.55) : t < 0.88 ? mix(c1, c2, (t - 0.55) / 0.33) : mix(c2, c3, (t - 0.88) / 0.12);
    vec2 cell = floor(vUv * uRes / 3.0);
    if (t < ${SCENE.sky.starsUpper.toFixed(2)} && hash(cell) > 0.9965) {
      col += vec3(0.25 + 0.55 * hash(cell + 7.0)) * (1.0 - t / ${SCENE.sky.starsUpper.toFixed(2)}) * uStars;
    }
    // Haze: the fog colour at the horizon, through white, into ice, then gone 120 px up.
    float u = clamp(px / 120.0, 0.0, 1.0);
    vec3 haze = mix(uBelow, uWhite, smoothstep(0.0, 0.25, u));
    haze = mix(haze, uIce, smoothstep(0.25, 1.0, u));
    col = mix(col, haze, pow(1.0 - u, 1.4));
    // The glow of the setting light at the vanishing point, resting on the horizon.
    float dx = (vUv.x - 0.5) * uRes.x / uRes.y;
    float w = ${SCENE.sun.width.toFixed(3)};
    float core = exp(-pow(dx / w, 2.0)) * exp(-px / ${SCENE.sun.heightPx.toFixed(1)});
    float halo = 0.18 * exp(-pow(dx / (w * 1.8), 2.0)) * exp(-px / ${(SCENE.sun.heightPx * 1.6).toFixed(1)});
    col += uSun * ${SCENE.sun.strength.toFixed(2)} * (core + halo) * smoothstep(0.0, 5.0, px);
  }
  col += (hash(gl_FragCoord.xy) - 0.5) / 255.0;
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`;

/** How dark the museum is (0 = dusk, 1 = black), written by the arrival; the sky dims everything through `dimColor`. */
export const skyUniforms = { uDim: { value: 0 } };

const BASE = {
  stops: SCENE.sky.stops.map(([, c]) => new THREE.Color(c)),
  below: new THREE.Color(SCENE.fog.color),
  ice: new THREE.Color(SCENE.haze[0]),
  white: new THREE.Color(SCENE.haze[1]),
  sun: new THREE.Color(SCENE.sun.color),
};

const SKY_STOPS = ['c0', 'c1', 'c2', 'c3'] as const;
const far = new THREE.Vector3();
const eye = new THREE.Vector3();

/** Height of the horizon on screen (0 = bottom, 1 = top) for a camera looking down the road. */
export function horizonOnScreen(camera: THREE.Camera): number {
  camera.updateMatrixWorld();
  far.set(0, 0, -1000).applyMatrix4(camera.matrixWorld);
  far.y = camera.getWorldPosition(eye).y;
  far.project(camera);
  return Number.isFinite(far.y) ? Math.min(1, Math.max(0, far.y * 0.5 + 0.5)) : 0.5;
}

/** Navy dusk sky with stars, the ice haze along the horizon and the sun glow at the vanishing point, in one pass. */
export function Sky() {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: skyVertex,
        fragmentShader: SKY_FRAGMENT,
        uniforms: {
          c0: { value: BASE.stops[0].clone() },
          c1: { value: BASE.stops[1].clone() },
          c2: { value: BASE.stops[2].clone() },
          c3: { value: BASE.stops[3].clone() },
          uBelow: { value: BASE.below.clone() },
          uIce: { value: BASE.ice.clone() },
          uWhite: { value: BASE.white.clone() },
          uSun: { value: BASE.sun.clone() },
          uHorizon: { value: 0.5 },
          uStars: { value: 1 },
          uRes: { value: new THREE.Vector2(1440, 900) },
          uDim: skyUniforms.uDim,
        },
        depthTest: false,
        depthWrite: false,
      }),
    [],
  );

  const mesh = useRef<THREE.Mesh>(null);
  const lastDark = useRef(Number.NaN);

  useFrame((state) => {
    if (!mesh.current) return;
    const u = (mesh.current.material as THREE.ShaderMaterial).uniforms;
    const dark = skyUniforms.uDim.value;
    (u.uRes.value as THREE.Vector2).set(state.size.width, state.size.height);
    u.uHorizon.value = horizonOnScreen(state.camera);
    // The colours only depend on the dimming: recompute them when it moves.
    if (dark === lastDark.current) return;
    lastDark.current = dark;
    for (let i = 0; i < SKY_STOPS.length; i++) dimColor(u[SKY_STOPS[i]].value, BASE.stops[i], dark);
    dimColor(u.uBelow.value, BASE.below, dark);
    dimColor(u.uIce.value, BASE.ice, dark);
    dimColor(u.uWhite.value, BASE.white, dark);
    dimColor(u.uSun.value, BASE.sun, Math.min(1, dark * 1.1));
    u.uStars.value = 1 - 0.3 * dark;
  });

  return (
    <mesh ref={mesh} name="sky" material={material} frustumCulled={false} renderOrder={-1000}>
      <planeGeometry args={[2, 2]} />
    </mesh>
  );
}
