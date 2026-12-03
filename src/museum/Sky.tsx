'use client';

import { useFrame, useThree } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { SCENE } from '@/lib/scene/config';
import { viewportStore } from '@/ui/stores';

const [, haze1] = SCENE.haze;
const HAZE_R = 60;

const skyVertex = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = position.xy * 0.5 + 0.5;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

const skyFragment = /* glsl */ `
uniform vec3 c0; uniform vec3 c1; uniform vec3 c2; uniform vec3 c3;
uniform vec3 uBelow; uniform float uDim; uniform vec2 uRes;
varying vec2 vUv;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main() {
  vec3 col = uBelow;
  if (vUv.y >= 0.5) {
    float t = 1.0 - (vUv.y - 0.5) / 0.5;
    col = t < 0.55 ? mix(c0, c1, t / 0.55) : t < 0.88 ? mix(c1, c2, (t - 0.55) / 0.33) : mix(c2, c3, (t - 0.88) / 0.12);
    vec2 cell = floor(vUv * uRes / 3.0);
    if (t < ${SCENE.sky.starsUpper.toFixed(2)} && hash(cell) > 0.9965) {
      col += vec3(0.25 + 0.55 * hash(cell + 7.0)) * (1.0 - t / ${SCENE.sky.starsUpper.toFixed(2)});
    }
  }
  gl_FragColor = vec4(col * (1.0 - uDim), 1.0);
  #include <colorspace_fragment>
}`;

const hazeVertex = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

// Band 200 px tall, 110 px above to 90 px below the horizon (mockup), plus a glow at the vanishing point.
const hazeFragment = /* glsl */ `
uniform vec3 uIce; uniform vec3 uWhite; uniform float uDim;
varying vec2 vUv;
void main() {
  float u = 1.0 - vUv.y;
  float a; vec3 col;
  if (u < 0.55) { a = 0.85 * u / 0.55; col = uIce; }
  else if (u < 0.62) { float k = (u - 0.55) / 0.07; a = mix(0.85, 0.9, k); col = mix(uIce, uWhite, k); }
  else { a = 0.9 * (1.0 - (u - 0.62) / 0.38); col = uWhite; }
  vec2 g = vec2((vUv.x - 0.5) / 0.32, (vUv.y - 0.45) * 200.0 / 26.0);
  float r = length(g);
  float glow = 0.7 * (r < 0.4 ? mix(0.9, 0.45, r / 0.4) : max(0.0, 0.45 * (1.0 - (r - 0.4) / 0.6)));
  col = mix(col, vec3(1.0), clamp(glow, 0.0, 1.0) * 0.6);
  gl_FragColor = vec4(col * (1.0 - uDim), max(a, glow) * (1.0 - uDim * 0.9));
  #include <colorspace_fragment>
}`;

export const skyUniforms = { uDim: { value: 0 } };

/** Navy dusk sky with stars (screen-space), and the ice haze band along the horizon (a far billboard). */
export function Sky() {
  const size = useThree((s) => s.size);
  const haze = useRef<THREE.Mesh>(null);

  const skyMaterial = useMemo(() => {
    const [s0, s1, s2, s3] = SCENE.sky.stops.map(([, c]) => new THREE.Color(c));
    return new THREE.ShaderMaterial({
      vertexShader: skyVertex,
      fragmentShader: skyFragment,
      uniforms: {
        c0: { value: s0 },
        c1: { value: s1 },
        c2: { value: s2 },
        c3: { value: s3 },
        uBelow: { value: new THREE.Color(SCENE.fog.color) },
        uRes: { value: new THREE.Vector2(1440, 900) },
        uDim: skyUniforms.uDim,
      },
      depthTest: false,
      depthWrite: false,
    });
  }, []);

  const hazeMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: hazeVertex,
        fragmentShader: hazeFragment,
        uniforms: {
          uIce: { value: new THREE.Color(SCENE.haze[0]) },
          uWhite: { value: new THREE.Color(haze1) },
          uDim: skyUniforms.uDim,
        },
        transparent: true,
        depthWrite: false,
      }),
    [],
  );

  useFrame((state) => {
    skyMaterial.uniforms.uRes.value.set(size.width, size.height);
    const mesh = haze.current;
    if (!mesh) return;
    const v = viewportStore.get();
    const h = 2 * v.f * Math.tan(((v.vfov / 2) * Math.PI) / 180);
    const w = v.aspect * h;
    const pxToWorld = HAZE_R / v.f;
    mesh.position.set(0, 10 * pxToWorld, state.camera.position.z - HAZE_R);
    mesh.scale.set(w * pxToWorld * 1.05, 200 * pxToWorld, 1);
  });

  return (
    <>
      <mesh material={skyMaterial} frustumCulled={false} renderOrder={-1000}>
        <planeGeometry args={[2, 2]} />
      </mesh>
      <mesh ref={haze} material={hazeMaterial} renderOrder={10}>
        <planeGeometry args={[1, 1]} />
      </mesh>
    </>
  );
}
