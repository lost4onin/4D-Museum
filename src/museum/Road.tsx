'use client';

import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { SCENE } from '@/lib/scene/config';
import { useStore, viewportStore } from '@/ui/stores';
import { sheenTexture } from './textures';

const R = SCENE.road;
const FAR = 300;
const DETAIL_FAR = 150;
const Y = SCENE.floorY;

/** A flat rectangle on the floor: centred at x, spanning road distance d0 → d1. */
function strip(x: number, width: number, d0: number, d1: number, lift: number) {
  const g = new THREE.PlaneGeometry(width, d1 - d0);
  g.rotateX(-Math.PI / 2);
  g.translate(x, Y + lift, -(d0 + d1) / 2);
  return g;
}

function diamond(halfAcross: number, halfAlong: number, hole = 0) {
  const quad = (s: number) => {
    const p = new THREE.Shape();
    p.moveTo(0, -halfAlong * s);
    p.lineTo(halfAcross * s, 0);
    p.lineTo(0, halfAlong * s);
    p.lineTo(-halfAcross * s, 0);
    p.closePath();
    return p;
  };
  const shape = quad(1);
  if (hole > 0) shape.holes.push(quad(hole));
  return new THREE.ShapeGeometry(shape);
}

function onFloor(g: THREE.BufferGeometry, d: number, lift: number) {
  g.rotateX(-Math.PI / 2);
  g.translate(0, Y + lift, -d);
  return g;
}

function roadSurface(hw: number) {
  const len = FAR - R.start;
  const g = new THREE.PlaneGeometry(hw * 2, len, 1, 160);
  g.rotateX(-Math.PI / 2);
  g.translate(0, Y + 0.004, -(R.start + len / 2));
  const near = new THREE.Color(R.near);
  const far = new THREE.Color(R.far);
  const pos = g.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const t = Math.min(1, Math.max(0, (-pos.getZ(i) - R.start) / 45));
    c.copy(near).lerp(far, t);
    colors.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return g;
}

function goldLines(hw: number) {
  const inner = hw - R.innerOffset;
  return mergeGeometries([
    strip(-hw, R.outerLine * 2, R.start, FAR, 0.008),
    strip(hw, R.outerLine * 2, R.start, FAR, 0.008),
    strip(-inner, R.innerLine * 2, R.start, FAR, 0.008),
    strip(inner, R.innerLine * 2, R.start, FAR, 0.008),
  ]);
}

function guideDashes() {
  const parts: THREE.BufferGeometry[] = [];
  for (let d = R.start; d < DETAIL_FAR; d += 0.6) {
    parts.push(strip(-R.guideX, 0.03, d, d + 0.18, 0.008), strip(R.guideX, 0.03, d, d + 0.18, 0.008));
  }
  return mergeGeometries(parts);
}

function crossbars(hw: number) {
  const parts: THREE.BufferGeometry[] = [];
  for (let d = Math.ceil(R.start / R.crossbarEvery) * R.crossbarEvery; d < DETAIL_FAR; d += R.crossbarEvery) {
    parts.push(strip(0, hw * 2, d - 0.02, d + 0.02, 0.007));
  }
  return mergeGeometries(parts);
}

function diamonds() {
  const parts: THREE.BufferGeometry[] = [];
  for (let d = R.diamondEvery; d < DETAIL_FAR; d += R.diamondEvery) {
    parts.push(onFloor(diamond(0.38, 0.55, 0.86), d, 0.01), onFloor(diamond(0.18, 0.28), d, 0.01));
  }
  return mergeGeometries(parts);
}

const goldMaterial = (opacity = 1) =>
  new THREE.MeshStandardMaterial({
    color: SCENE.gold,
    emissive: '#6B3F00',
    emissiveIntensity: 0.35,
    metalness: 0.35,
    roughness: 0.35,
    transparent: opacity < 1,
    opacity,
    depthWrite: opacity === 1,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

/** The royal road: crimson polished marble with gold borders, crossbars and inlaid diamonds. */
export function Road() {
  const { roadHW } = useStore(viewportStore);

  const parts = useMemo(
    () => ({
      surface: roadSurface(roadHW),
      lines: goldLines(roadHW),
      bars: crossbars(roadHW),
      dashes: guideDashes(),
      gems: diamonds(),
      sheen: strip(0, 2.4, R.start, FAR, 0.006),
    }),
    [roadHW],
  );
  const materials = useMemo(
    () => ({
      surface: new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.22,
        metalness: 0.1,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
      sheen: new THREE.MeshBasicMaterial({ map: sheenTexture(), transparent: true, depthWrite: false }),
      gold: goldMaterial(),
      bars: goldMaterial(0.5),
      dashes: goldMaterial(0.55),
    }),
    [],
  );

  useEffect(() => () => Object.values(parts).forEach((g) => g?.dispose()), [parts]);

  return (
    <group>
      <mesh geometry={parts.surface} material={materials.surface} />
      <mesh geometry={parts.sheen} material={materials.sheen} />
      <mesh geometry={parts.lines} material={materials.gold} />
      <mesh geometry={parts.bars} material={materials.bars} />
      <mesh geometry={parts.dashes} material={materials.dashes} />
      <mesh geometry={parts.gems} material={materials.gold} />
    </group>
  );
}
