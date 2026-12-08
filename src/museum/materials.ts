import * as THREE from 'three';
import { SCENE } from '@/lib/scene/config';
import type { Role } from './look/roles';

/** Keeps everything above the quartz: columns and items rising out of the ground are cut at the floor. */
export const FLOOR_CLIP = [new THREE.Plane(new THREE.Vector3(0, 1, 0), -SCENE.floorY)];

/** Shared animation clock of the scene's shaders (held at 0 under reduced motion). */
export const lookUniforms = { uTime: { value: 0 } };

/** Gold leaf: real metal, coloured by what it reflects. The UI gold (#FFA51F) appears through the reflection tint. */
export const GOLD_LEAF = '#E8B04A';
export const ICE = '#9ED8EE';

export const marble = (opacity = 1) =>
  new THREE.MeshStandardMaterial({
    color: '#EEECE7',
    roughness: 0.38,
    metalness: 0,
    clippingPlanes: FLOOR_CLIP,
    transparent: opacity < 1,
    opacity,
    dithering: true,
  });

export const gold = (opacity = 1) =>
  new THREE.MeshStandardMaterial({
    color: GOLD_LEAF,
    metalness: 1,
    roughness: 0.28,
    envMapIntensity: 1.2,
    clippingPlanes: FLOOR_CLIP,
    transparent: opacity < 1,
    opacity,
  });

export const ice = (opacity = 0.45) =>
  new THREE.MeshPhysicalMaterial({
    color: '#CFEFFA',
    emissive: '#2F6A86',
    emissiveIntensity: 0.18,
    roughness: 0.05,
    metalness: 0,
    ior: 1.5,
    specularIntensity: 1,
    envMapIntensity: 1.5,
    clippingPlanes: FLOOR_CLIP,
    transparent: true,
    opacity,
    depthWrite: false,
  });

export const glowing = (color: string, opacity = 1) =>
  new THREE.MeshBasicMaterial({
    color,
    clippingPlanes: FLOOR_CLIP,
    transparent: true,
    opacity,
    toneMapped: false,
  });

const porcelain = (future: boolean) =>
  new THREE.MeshPhysicalMaterial({
    color: future ? '#E4F1F6' : '#F2EFE8',
    roughness: 0.35,
    clearcoat: 0.4,
    clearcoatRoughness: 0.25,
    clippingPlanes: FLOOR_CLIP,
    dithering: true,
  });

const lacquer = () =>
  new THREE.MeshPhysicalMaterial({
    color: '#0B1433',
    roughness: 0.25,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
    clippingPlanes: FLOOR_CLIP,
    dithering: true,
  });

const glow = () =>
  new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, clippingPlanes: FLOOR_CLIP });

/**
 * "Souvenir du futur": the item stays opaque and crisp, and fades through light instead: an ice rim (fresnel), faint
 * scanlines in its own height that vanish before they could alias, and a slow bright sweep. All of it is clipped to the
 * item's silhouette because it is the item's own shading.
 */
export const MEMORY_FRAGMENT = /* glsl */ `
{
  vec3 memIce = vec3(0.34, 0.69, 0.84);
  float memFres = pow(1.0 - clamp(abs(dot(normalize(normal), normalize(vViewPosition))), 0.0, 1.0), 2.0);
  float memLine = vMemY * 34.0 + uTime * 0.15;
  float memFade = 1.0 - smoothstep(0.25, 0.6, fwidth(memLine));
  float memScan = mix(1.0, 0.84 + 0.16 * step(0.5, fract(memLine)), memFade);
  float memSweep = smoothstep(0.07, 0.0, abs(fract(vMemY * 0.45 - uTime * 0.12) - 0.5));
  outgoingLight = mix(outgoingLight, outgoingLight * 0.8 + memIce * 0.12, 0.45) * memScan;
  outgoingLight += memIce * (0.6 * memFres + 0.3 * memSweep);
}
`;

/** Turns a material into its "souvenir du futur" version (shader patch, same lighting otherwise). */
export function asMemory<T extends THREE.Material>(material: T): T {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = lookUniforms.uTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vMemY;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMemY = position.y;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;\nvarying float vMemY;')
      .replace('#include <opaque_fragment>', `${MEMORY_FRAGMENT}\n#include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => 'memory';
  material.userData.memory = true;
  return material;
}

const FACTORY: Record<Role, (future: boolean) => THREE.Material> = {
  porcelain,
  gold: () => gold(),
  ice: () => ice(),
  lacquer,
  glow,
};

const shared = new Map<string, THREE.Material>();

/**
 * The shared material of an item role: one instance per role for all the past works and one for all the future ones,
 * so 16 items cost at most 10 programs and their draw calls can be merged by role.
 */
export function itemMaterial(role: Role, future = false): THREE.Material {
  const key = `${role}:${future ? 'future' : 'past'}`;
  let m = shared.get(key);
  if (!m) {
    m = FACTORY[role](future);
    if (future && role !== 'glow') asMemory(m);
    m.userData.role = role;
    m.userData.shared = true;
    m.name = `item:${key}`;
    shared.set(key, m);
  }
  return m;
}
