'use client';

import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import type { ExhibitKind } from '@/content/types';
import { PRISM_BEAMS } from '@/models/2026-prisme-ia.js';
import { beamGeometry, beamMaterial } from './look/beams';
import { qualityStore } from './look/quality';
import { FLOOR_CLIP, glowing, gold, ice, marble } from './materials';
import { buildModel, disposeModel, hasModel, MODEL_TOP } from './modelItem';
import { paintingTexture } from './textures';

/** Height of each placeholder above its base, used to place the label. */
export const ITEM_TOP: Record<ExhibitKind, number> = {
  sculpture: 1.2,
  painting: 1.2,
  gem: 1.05,
  logo: 1.05,
  lens: 1.35,
  model: MODEL_TOP,
};

interface ItemProps {
  kind: ExhibitKind;
  canvas?: 'A' | 'B' | 'C';
  /** Id of a procedural model, for kind 'model'. */
  model?: string;
  /** 0.8 for "souvenirs du futur". */
  opacity?: number;
}

function Bust({ opacity }: { opacity: number }) {
  const m = useMemo(() => {
    const base = marble(opacity);
    base.color.set('#BEBBB5');
    return { stone: marble(opacity), base };
  }, [opacity]);
  return (
    <group>
      <mesh material={m.base} position={[0, 0.05, 0]}>
        <boxGeometry args={[0.48, 0.1, 0.36]} />
      </mesh>
      <mesh material={m.stone} position={[0, 0.3, 0]} scale={[1, 1, 0.62]}>
        <cylinderGeometry args={[0.22, 0.42, 0.4, 32]} />
      </mesh>
      <mesh material={m.stone} position={[0, 0.61, 0]}>
        <cylinderGeometry args={[0.1, 0.11, 0.24, 24]} />
      </mesh>
      <mesh material={m.stone} position={[0, 0.92, 0]} scale={[1, 1.25, 1.05]}>
        <sphereGeometry args={[0.19, 32, 24]} />
      </mesh>
    </group>
  );
}

function Painting({ opacity, variant }: { opacity: number; variant: 'A' | 'B' | 'C' }) {
  const m = useMemo(() => {
    const canvasMat = new THREE.MeshBasicMaterial({
      map: paintingTexture(variant),
      clippingPlanes: FLOOR_CLIP,
      transparent: opacity < 1,
      opacity: opacity < 1 ? 0.75 : 1,
    });
    return { frame: gold(opacity), canvas: canvasMat };
  }, [opacity, variant]);
  return (
    <group>
      <mesh material={m.frame} position={[0, 0.06, 0]}>
        <boxGeometry args={[0.24, 0.12, 0.12]} />
      </mesh>
      <mesh material={m.frame} position={[0, 0.62, 0]}>
        <boxGeometry args={[1.4, 1.0, 0.07]} />
      </mesh>
      <mesh material={m.canvas} position={[0, 0.62, 0.037]}>
        <planeGeometry args={[1.22, 0.82]} />
      </mesh>
    </group>
  );
}

function Gem({ opacity }: { opacity: number }) {
  const m = useMemo(() => ({ stone: ice(0.85 * opacity), mount: gold(opacity) }), [opacity]);
  return (
    <group>
      <mesh material={m.mount} position={[0, 0.07, 0]}>
        <coneGeometry args={[0.16, 0.14, 4]} />
      </mesh>
      <mesh material={m.stone} position={[0, 0.58, 0]}>
        <icosahedronGeometry args={[0.45, 0]} />
      </mesh>
    </group>
  );
}

function Logo({ opacity }: { opacity: number }) {
  const m = useMemo(() => gold(opacity), [opacity]);
  return (
    <group position={[0, 0.55, 0]}>
      <mesh material={m}>
        <torusGeometry args={[0.38, 0.07, 20, 64]} />
      </mesh>
      <mesh material={m} position={[0, 0.32, 0]}>
        <boxGeometry args={[0.14, 0.45, 0.1]} />
      </mesh>
    </group>
  );
}

function Lens() {
  const m = useMemo(
    () => ({
      ring: gold(),
      lens: ice(0.7),
      prism: glowing('#FFFFFF', 0.35),
      white: glowing('#FFFFFF'),
      ice: glowing('#9ED8EE'),
      gold: glowing('#FFA51F'),
      particles: new THREE.PointsMaterial({
        color: '#9ED8EE',
        size: 0.035,
        transparent: true,
        opacity: 0.85,
        clippingPlanes: FLOOR_CLIP,
      }),
    }),
    [],
  );
  const particles = useMemo(() => {
    const pts = new Float32Array(40 * 3);
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2 + Math.sin(i * 12.9898) * 0.6;
      const r = 0.7 + ((i * 37) % 11) / 11;
      pts.set([Math.cos(a) * r, Math.sin(a) * r, (((i * 53) % 7) / 7 - 0.5) * 0.4], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pts, 3));
    return g;
  }, []);
  const ray = (len: number, angle: number, material: THREE.Material, x: number) => (
    <mesh material={material} position={[x, 0, 0]} rotation={[0, 0, angle]}>
      <boxGeometry args={[len, 0.025, 0.025]} />
    </mesh>
  );
  return (
    <group>
      <mesh material={m.ring} position={[0, 0.09, 0]}>
        <cylinderGeometry args={[0.08, 0.2, 0.18, 4]} />
      </mesh>
      <group position={[0, 0.75, 0]}>
        <mesh material={m.ring}>
          <torusGeometry args={[0.62, 0.035, 16, 64]} />
        </mesh>
        <mesh material={m.lens} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.55, 0.55, 0.06, 48]} />
        </mesh>
        <mesh material={m.prism} position={[0, 0, 0.05]}>
          <coneGeometry args={[0.3, 0.5, 3]} />
        </mesh>
        {ray(0.75, -0.08, m.white, -0.5)}
        {ray(0.8, 0.14, m.white, 0.55)}
        {ray(0.8, 0.0, m.ice, 0.55)}
        {ray(0.8, -0.14, m.gold, 0.55)}
        <points geometry={particles} material={m.particles} />
      </group>
    </group>
  );
}

export const PRISM_ID = '2026-prisme-ia';

/**
 * The final work's glass: real transmission with dispersion on desktop (three renders the scene behind it once more,
 * affordable at the arrival), an iridescent clear glass on the mobile tier.
 */
export function prismGlass(transmission: boolean): THREE.MeshPhysicalMaterial {
  const common = {
    color: '#F4FBFF',
    roughness: 0.02,
    metalness: 0,
    ior: 1.52,
    specularIntensity: 1,
    envMapIntensity: 1.6,
    clippingPlanes: FLOOR_CLIP,
  };
  if (transmission) {
    return new THREE.MeshPhysicalMaterial({
      ...common,
      transmission: 1,
      thickness: 0.35,
      dispersion: 0.6,
      attenuationColor: '#CFEFFA',
      attenuationDistance: 1.2,
      // A faint inner light: the hero must read even against the dark of the arrival.
      emissive: '#9ED8EE',
      emissiveIntensity: 0.22,
      iridescence: 0.6,
    });
  }
  return new THREE.MeshPhysicalMaterial({
    ...common,
    transparent: true,
    opacity: 0.55,
    iridescence: 1,
    iridescenceIOR: 1.6,
    depthWrite: false,
  });
}

/** Prisme: the glass body gets its own material, and the white beam it splits into white, ice and gold is drawn as soft light. */
function dressPrism(item: THREE.Group) {
  const body = item.getObjectByName('part:ice') as THREE.Mesh | undefined;
  if (body) body.material = prismGlass(qualityStore.get().transmission);
  const beams = new THREE.Mesh(beamGeometry(PRISM_BEAMS), beamMaterial());
  beams.name = 'prism-beams';
  beams.renderOrder = 3;
  item.add(beams);
}

/** One of the 16 procedural milestone models, scaled to the museum and cut at the floor. */
function Model({ id, opacity }: { id: string; opacity: number }) {
  const object = useMemo(() => {
    const item = buildModel(id, opacity);
    if (id === PRISM_ID) dressPrism(item);
    return item;
  }, [id, opacity]);
  useEffect(() => () => disposeModel(object), [object]);
  return <primitive object={object} />;
}

/** The 3D item of an exhibit, base at y = 0: a milestone model, or a placeholder shape for the other kinds. */
export function ItemMesh({ kind, canvas = 'A', model, opacity = 1 }: Readonly<ItemProps>) {
  switch (kind) {
    case 'model':
      return hasModel(model) ? <Model id={model} opacity={opacity} /> : <Gem opacity={opacity} />;
    case 'sculpture':
      return <Bust opacity={opacity} />;
    case 'painting':
      return <Painting opacity={opacity} variant={canvas} />;
    case 'gem':
      return <Gem opacity={opacity} />;
    case 'logo':
      return <Logo opacity={opacity} />;
    case 'lens':
      return <Lens />;
  }
}
