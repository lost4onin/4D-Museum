'use client';

import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { SCENE } from '@/lib/scene/config';
import { emergeFor, labelShown, sinkOffset } from '@/lib/scene/emerge';
import { settleAngle } from '@/lib/exhibit/flight';
import { bobOffset, hoverAngle } from '@/lib/scene/motion';
import { toThreeZ } from '@/lib/scene/projection';
import type { PlacedExhibit } from '@/lib/layout/exhibits';
import { dispatchFlight, flightStore, hoverStore, reducedMotion, useStore } from '@/ui/stores';
import { camD } from './CameraRig';
import { Column } from './Column';
import { FutureEffect } from './FutureEffect';
import { GroundRing } from './GroundRing';
import { HoverOrbit } from './HoverOrbit';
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

const TAU = Math.PI * 2;

type Spin = { t: number; base: number };

/** Hovered: one turn per 6 s from where it was. Released: turns back the short way to face the visitor. */
function stepTurn(obj: THREE.Object3D, hovering: boolean, spin: Spin, dt: number) {
  if (hovering) {
    spin.t += dt;
    obj.rotation.y = (spin.base + hoverAngle(spin.t)) % TAU;
    return;
  }
  const target = settleAngle(obj.rotation.y);
  obj.rotation.y = THREE.MathUtils.damp(obj.rotation.y, target, 6, dt);
  if (Math.abs(obj.rotation.y - target) < 1e-3) obj.rotation.y = 0;
  spin.t = 0;
  spin.base = obj.rotation.y;
}

function clearHover(id: string) {
  if (hoverStore.get() !== id) return;
  hoverStore.set(null);
  document.body.style.cursor = '';
}

/** A column rising out of the quartz with distance, its item floating above, and its label. */
export function ExhibitStand({ placed }: Readonly<{ placed: PlacedExhibit }>) {
  const { exhibit, x, d } = placed;
  const stand = useRef<THREE.Group>(null);
  const item = useRef<THREE.Group>(null);
  const ring = useRef<THREE.Group>(null);
  const shadow = useRef<THREE.Mesh>(null);
  const labelOn = useRef(false);
  const k = useRef(0);
  const spin = useRef<Spin>({ t: 0, base: 0 });
  const [showLabel, setShowLabel] = useState(false);
  const hovered = useStore(hoverStore) === exhibit.id;
  const flight = useStore(flightStore);
  const away = flight.status !== 'idle' && flight.id === exhibit.id;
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
      ice: new THREE.MeshBasicMaterial({
        map: glowTexture(),
        color: '#9ED8EE',
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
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

  const onOver = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    if (k.current < SCENE.emerge.labelFrom || flightStore.get().status !== 'idle') return;
    hoverStore.set(exhibit.id);
    document.body.style.cursor = 'pointer';
  };
  const onOut = () => clearHover(exhibit.id);
  const onClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (k.current < SCENE.emerge.labelFrom) return;
    clearHover(exhibit.id);
    dispatchFlight({ type: 'select', id: exhibit.id, now: performance.now() });
  };

  useFrame((state, delta) => {
    const r = d - camD(state.camera);
    const kNow = emergeFor(r, reduced);
    k.current = kNow;
    const hoveringNow = hoverStore.get() === exhibit.id;
    if (hoveringNow && (kNow < SCENE.emerge.labelFrom || flightStore.get().status !== 'idle')) clearHover(exhibit.id);
    if (stand.current) {
      stand.current.visible = kNow > 0.001;
      stand.current.position.y = SCENE.floorY + sinkOffset(kNow);
    }
    if (ring.current) {
      ring.current.visible = kNow < 1;
      const glow = ring.current.getObjectByName('glow') as THREE.Mesh | undefined;
      if (glow) (glow.material as THREE.MeshBasicMaterial).opacity = 0.5 * (1 - kNow);
    }
    const bob = bobOffset(state.clock.elapsedTime + phase, reduced);
    if (item.current) {
      item.current.position.y = ITEM_BASE + bob;
      stepTurn(item.current, hoveringNow && !reduced, spin.current, Math.min(delta, 0.1));
    }
    if (shadow.current) (shadow.current.material as THREE.MeshBasicMaterial).opacity = 0.28 * (1 - bob / 0.12);
    const visible = labelShown(r, kNow);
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
        <group ref={item} position={[0, ITEM_BASE, 0]} visible={!away} onPointerOver={onOver} onPointerOut={onOut} onClick={onClick}>
          <ItemMesh kind={exhibit.kind} canvas={exhibit.canvas} model={exhibit.model} opacity={exhibit.future ? 0.8 : 1} />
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
        {hovered && <HoverOrbit y={ITEM_BASE + top / 2} />}
        {away && (
          <mesh material={m.ice} position={[0, ITEM_BASE, 0]} rotation-x={-Math.PI / 2}>
            <circleGeometry args={[0.45, 32]} />
          </mesh>
        )}
        {showLabel && <ItemLabel exhibit={exhibit} hovered={hovered} position={[0, ITEM_BASE + top + 0.3, 0]} />}
      </group>
    </group>
  );
}
