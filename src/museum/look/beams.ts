import * as THREE from 'three';

export interface Beam {
  from: readonly number[];
  to: readonly number[];
  color: string;
  width: number;
}

/**
 * Soft light ribbons: one quad per beam, merged, each with its colour. `uv.x` runs along the beam, `uv.y` across it,
 * so the shader can give a gaussian cross-section and fade the ends.
 */
export function beamGeometry(beams: readonly Beam[]): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const c = new THREE.Color();
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const side = new THREE.Vector3();
  const z = new THREE.Vector3(0, 0, 1);
  for (const beam of beams) {
    a.fromArray(beam.from as number[]);
    b.fromArray(beam.to as number[]);
    side.subVectors(b, a).cross(z).normalize().multiplyScalar(beam.width * 1.5);
    const corners = [a.clone().sub(side), b.clone().sub(side), b.clone().add(side), a.clone().add(side)];
    const quadUv = [[0, 0], [1, 0], [1, 1], [0, 1]];
    c.set(beam.color);
    for (const i of [0, 1, 2, 0, 2, 3]) {
      positions.push(corners[i].x, corners[i].y, corners[i].z);
      uvs.push(quadUv[i][0], quadUv[i][1]);
      colors.push(c.r, c.g, c.b);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return g;
}

export const BEAM_FRAGMENT = /* glsl */ `
uniform float uLevel;
varying vec2 vUv;
varying vec3 vColor;
void main() {
  float across = (vUv.y - 0.5) * 2.0;
  float core = exp(-across * across * 9.0);
  float ends = smoothstep(0.0, 0.12, vUv.x) * (1.0 - smoothstep(0.55, 1.0, vUv.x) * 0.85);
  gl_FragColor = vec4(vColor * core * ends * uLevel, 1.0);
}`;

export const BEAM_VERTEX = /* glsl */ `
varying vec2 vUv;
varying vec3 vColor;
#include <clipping_planes_pars_vertex>
void main() {
  vUv = uv;
  vColor = color;
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <clipping_planes_vertex>
}`;

export function beamMaterial(level = 1): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: BEAM_VERTEX,
    fragmentShader: `#include <clipping_planes_pars_fragment>\n${BEAM_FRAGMENT.replace('void main() {', 'void main() {\n  #include <clipping_planes_fragment>')}`,
    uniforms: { uLevel: { value: level } },
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    toneMapped: false,
    clipping: true,
  });
}
