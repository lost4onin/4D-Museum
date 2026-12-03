'use client';

import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { SCENE } from '@/lib/scene/config';
import { emergeFor, labelShown, sinkOffset } from '@/lib/scene/emerge';
import { bobOffset } from '@/lib/scene/motion';
import { toThreeZ } from '@/lib/scene/projection';
import type { PlacedExhibit } from '@/lib/layout/exhibits';
import { reducedMotion } from '@/ui/stores';
import { camD } from './CameraRig';
import { Column } from './Column';
import { FutureEffect } from './FutureEffect';
import { GroundRing } from './GroundRing';
import { ITEM_TOP, ItemMesh } from './ItemMesh';
import { ItemLabel } from './ItemLabel';
import { FLOOR_CLIP } from './materials';
import { itemRefs } from './registry';
import { glowTexture } from './textures';

const ITEM_BASE = SCENE.column.height + SCENE.float.height;
const SPARKS: [number, number][] = [
  [-0.22, -0.14],
  [0.18, -0.2],
  [0.02, -0.26],
];

/** A column rising out of the quartz with distance, its item floating above, and its label. */
export function ExhibitStand({ placed }: Readonly<{ placed: PlacedExhibit }>) {
  const { exhibit, x, d } = placed;
  const stand = useRef<THREE.Group>(null);
  const item = useRef<THREE.Group>(null);
  const ring = useRef<THREE.Group>(null);
  const shadow = useRef<THREE.Mesh>(null);
  const labelOn = useRef(false);
  const [showLabel, setShowLabel] = useState(false);
  const reduced = useMemo(() => reducedMotion(), []);
  const top = ITEM_TOP[exhibit.kind];
  const phase = (exhibit.year % 3) * 0.9;

  const m = useMemo(
    () => ({
      shadow: new THREE.MeshBasicMaterial({
        color: '#0B1433',
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
        clippingPlanes: FLOOR_CLIP,
      }),
      glow: new THREE.MeshBasicMaterial({
        map: glowTexture(),
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        clippingPlanes: FLOOR_CLIP,
      }),
      spark: new THREE.MeshBasicMaterial({ color: '#9ED8EE', transparent: true, opacity: 0.8, clippingPlanes: FLOOR_CLIP }),
    }),
    [],
  );

  useEffect(() => {
    const obj = item.current;
    if (obj) itemRefs.set(exhibit.id, obj);
    return () => {
      itemRefs.delete(exhibit.id);
    };
  }, [exhibit.id]);

  useFrame((state) => {
    const r = d - camD(state.camera);
    const k = emergeFor(r, reduced);
    if (stand.current) {
      stand.current.visible = k > 0.001;
      stand.current.position.y = SCENE.floorY + sinkOffset(k);
    }
    if (ring.current) {
      ring.current.visible = k < 1;
      const glow = ring.current.getObjectByName('glow') as THREE.Mesh | undefined;
      if (glow) (glow.material as THREE.MeshBasicMaterial).opacity = 0.5 * (1 - k);
    }
    const bob = bobOffset(state.clock.elapsedTime + phase, reduced);
    if (item.current) item.current.position.y = ITEM_BASE + bob;
    if (shadow.current) (shadow.current.material as THREE.MeshBasicMaterial).opacity = 0.28 * (1 - bob / 0.12);
    const visible = labelShown(r, k);
    if (visible !== labelOn.current) {
      labelOn.current = visible;
      setShowLabel(visible);
    }
  });

  return (
    <group position={[x, 0, toThreeZ(d)]}>
      <GroundRing ref={ring} />
      <group ref={stand}>
        <Column />
        <mesh ref={shadow} material={m.shadow} position={[0, SCENE.column.height + 0.003, 0]} rotation-x={-Math.PI / 2}>
          <circleGeometry args={[0.36, 32]} />
        </mesh>
        <group ref={item} position={[0, ITEM_BASE, 0]}>
          <ItemMesh kind={exhibit.kind} canvas={exhibit.canvas} opacity={exhibit.future ? 0.8 : 1} />
          {exhibit.future && <FutureEffect height={top} seed={exhibit.year} reduced={reduced} />}
          <mesh material={m.glow} position={[0, -0.06, 0]} rotation-x={-Math.PI / 2}>
            <planeGeometry args={[0.9, 0.9]} />
          </mesh>
          {SPARKS.map(([sx, sy]) => (
            <mesh key={sx} material={m.spark} position={[sx, sy, 0.1]}>
              <sphereGeometry args={[0.018, 8, 8]} />
            </mesh>
          ))}
        </group>
        {showLabel && <ItemLabel exhibit={exhibit} position={[0, ITEM_BASE + top + 0.3, 0]} />}
      </group>
    </group>
  );
}
