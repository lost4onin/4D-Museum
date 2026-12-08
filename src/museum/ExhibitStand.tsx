'use client';

import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { emit } from '@/lib/events';
import { SCENE } from '@/lib/scene/config';
import {
  bobWeight,
  emergeFor,
  emergeU,
  glint,
  isRisen,
  itemFade,
  itemLift,
  itemPhase,
  labelShown,
  riseHalflife,
  sinkOffset,
} from '@/lib/scene/emerge';
import { settleAngle } from '@/lib/exhibit/flight';
import { bobOffset, bobPeriod, bobPhase, hoverSpinRate } from '@/lib/scene/motion';
import { settle, springStep } from '@/lib/scene/spring';
import { toThreeZ } from '@/lib/scene/projection';
import type { PlacedExhibit } from '@/lib/layout/exhibits';
import { dispatchFlight, flightStore, hoverStore, reducedMotion, useStore } from '@/ui/stores';
import { camD } from './CameraRig';
import { contactShadowTexture } from './column/shadowTexture';
import { columnSlots, labelAnchors } from './column/slots';
import { FutureEffect } from './FutureEffect';
import { driveRing, GroundRing } from './GroundRing';
import { HoverOrbit } from './HoverOrbit';
import { ITEM_TOP, ItemMesh } from './ItemMesh';
import { FLOOR_CLIP } from './materials';
import { itemRefs } from './registry';
import { glowTexture } from './textures';

const H = SCENE.column.height;
const SPARKS: [number, number][] = [
  [-0.22, -0.14],
  [0.18, -0.2],
  [0.02, -0.26],
];
/** The label's stem ends this far above the item's top. */
const LABEL_GAP = 0.22;

type Spin = { held: number };
type Rise = { x: number; v: number; ready: boolean; lastR: number };

/** Hovered: the spin eases in to one turn per 6 s. Released: turns back the short way to face the visitor. */
function stepTurn(obj: THREE.Object3D, hovering: boolean, spin: Spin, dt: number) {
  if (hovering) {
    spin.held += dt;
    obj.rotation.y = (obj.rotation.y + hoverSpinRate(spin.held) * dt) % (Math.PI * 2);
    return;
  }
  spin.held = 0;
  const target = settleAngle(obj.rotation.y);
  obj.rotation.y = THREE.MathUtils.damp(obj.rotation.y, target, 6, dt);
  if (Math.abs(obj.rotation.y - target) < 1e-3) obj.rotation.y = 0;
}

/** Sets the opacity of an object's own material (meshes and sprites of this stand each have one). */
function setOpacity(obj: THREE.Object3D | null | undefined, opacity: number) {
  const material = (obj as THREE.Mesh | null | undefined)?.material as THREE.Material | undefined;
  if (material) material.opacity = opacity;
}

export function clearHover(id: string) {
  if (hoverStore.get() !== id) return;
  hoverStore.set(null);
  document.body.style.cursor = '';
}

/** Hover an exhibit (from its item, its column or its label), if nothing is flying. */
export function hoverExhibit(id: string) {
  if (flightStore.get().status !== 'idle' || hoverStore.get() === id) return;
  hoverStore.set(id);
  emit({ type: 'exhibit.hovered', id });
}

/** Opens an exhibit's cartel: the click flight into the vitrine. */
export function openExhibit(id: string) {
  if (flightStore.get().status !== 'idle') return;
  clearHover(id);
  dispatchFlight({ type: 'select', id, now: performance.now() });
}

/** Advances a column's rise toward its distance target through a critically damped spring (never above 1). */
function stepRise(rise: Rise, goal: number, dt: number, reduced: boolean) {
  if (reduced || !rise.ready) {
    rise.x = goal;
    rise.v = 0;
    rise.ready = true;
    return;
  }
  const s = settle(springStep(rise.x, rise.v, goal, riseHalflife(rise.x, goal), dt), goal);
  rise.x = Math.min(1, Math.max(0, s.x));
  rise.v = rise.x === s.x ? s.v : 0;
}

/**
 * A column rising out of the quartz with distance, its item lifting off once the column stands, and the label's anchor.
 * The column itself is drawn by the colonnade (instanced); this stand moves its slot.
 */
export function ExhibitStand({ placed, index = 0 }: Readonly<{ placed: PlacedExhibit; index?: number }>) {
  const { exhibit, x, d, side } = placed;
  const stand = useRef<THREE.Group>(null);
  const item = useRef<THREE.Group>(null);
  const ring = useRef<THREE.Group>(null);
  const contact = useRef<THREE.Mesh>(null);
  const shadow = useRef<THREE.Mesh>(null);
  const glow = useRef<THREE.Mesh>(null);
  const sparks = useRef<THREE.Group>(null);
  const shine = useRef<THREE.Sprite>(null);
  const spin = useRef<Spin>({ held: 0 });
  const rise = useRef<Rise>({ x: 0, v: 0, ready: false, lastR: Number.NaN });
  const hovered = useStore(hoverStore) === exhibit.id;
  const flight = useStore(flightStore);
  const away = flight.status !== 'idle' && flight.id === exhibit.id;
  const reduced = useMemo(() => reducedMotion(), []);
  const top = ITEM_TOP[exhibit.kind];
  const period = bobPeriod(index);
  const phase = bobPhase(index, period);
  const z = toThreeZ(d);

  const m = useMemo(
    () => ({
      shadow: new THREE.MeshBasicMaterial({
        color: '#0B1433',
        transparent: true,
        opacity: 0,
        depthWrite: false,
        clippingPlanes: FLOOR_CLIP,
      }),
      contact: new THREE.MeshBasicMaterial({
        map: contactShadowTexture(),
        transparent: true,
        opacity: 0,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      }),
      glow: new THREE.MeshBasicMaterial({
        map: glowTexture(),
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        clippingPlanes: FLOOR_CLIP,
      }),
      glint: new THREE.SpriteMaterial({
        map: glowTexture(),
        color: '#FFC560',
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
      spark: new THREE.MeshBasicMaterial({ color: '#9ED8EE', transparent: true, opacity: 0, clippingPlanes: FLOOR_CLIP }),
      ice: new THREE.MeshBasicMaterial({
        map: glowTexture(),
        color: '#9ED8EE',
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
      hit: new THREE.MeshBasicMaterial({ visible: false }),
    }),
    [],
  );

  useEffect(() => {
    const obj = item.current;
    if (obj) itemRefs.set(exhibit.id, obj);
    return () => {
      itemRefs.delete(exhibit.id);
      columnSlots.delete(exhibit.id);
      labelAnchors.delete(exhibit.id);
    };
  }, [exhibit.id]);

  const onOver = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    if (!isRisen(rise.current.x)) return;
    hoverExhibit(exhibit.id);
    if (hoverStore.get() === exhibit.id) document.body.style.cursor = 'pointer';
  };
  const onOut = () => clearHover(exhibit.id);
  const onClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (!isRisen(rise.current.x)) return;
    openExhibit(exhibit.id);
  };

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.1);
    const r = d - camD(state.camera);
    const s = rise.current;
    if (s.lastR > 0 && r <= 0) emit({ type: 'museum.walked', year: exhibit.year });
    s.lastR = r;
    stepRise(s, emergeFor(r, reduced), dt, reduced);
    const k = s.x;
    const v = reduced ? 1 : itemPhase(k);
    const risen = isRisen(k);
    if (hoverStore.get() === exhibit.id && (!risen || flightStore.get().status !== 'idle')) clearHover(exhibit.id);

    const baseY = SCENE.floorY + sinkOffset(k);
    if (stand.current) {
      stand.current.visible = k > 0.001;
      stand.current.position.y = baseY;
    }
    columnSlots.set(exhibit.id, { x, y: k > 0.001 ? baseY : -1000, z });
    if (ring.current) driveRing(ring.current, k, emergeU(r), reduced);
    setOpacity(contact.current, 0.5 * Math.max(0, (k - 0.9) / 0.1));

    const bob = bobOffset(state.clock.elapsedTime + phase, reduced, period) * bobWeight(v);
    const lift = reduced ? SCENE.float.height : itemLift(v);
    const fade = itemFade(v);
    if (item.current) {
      item.current.position.y = H + lift + bob;
      stepTurn(item.current, hoverStore.get() === exhibit.id && !reduced, spin.current, dt);
    }
    setOpacity(shadow.current, 0.28 * fade * (1 - bob / 0.12));
    setOpacity(glow.current, 0.55 * fade);
    sparks.current?.children.forEach((spark) => setOpacity(spark, 0.8 * fade));
    setOpacity(shine.current, reduced ? 0 : 0.95 * glint(v));

    labelAnchors.set(exhibit.id, {
      exhibit,
      side,
      x,
      y: baseY + H + lift + top + LABEL_GAP,
      z,
      r,
      show: labelShown(r, k) && !away,
    });
  });

  return (
    <group position={[x, 0, z]}>
      <GroundRing ref={ring} />
      <mesh ref={contact} material={m.contact} position={[0, SCENE.floorY + 0.006, 0]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[1.7, 1.7]} />
      </mesh>
      <group ref={stand}>
        <mesh name="column-hit" material={m.hit} position={[0, H / 2, 0]} onPointerOver={onOver} onPointerOut={onOut} onClick={onClick}>
          <cylinderGeometry args={[0.46, 0.46, H, 12]} />
        </mesh>
        <mesh ref={shadow} material={m.shadow} position={[0, H + 0.003, 0]} rotation-x={-Math.PI / 2}>
          <circleGeometry args={[0.32, 32]} />
        </mesh>
        <sprite ref={shine} material={m.glint} position={[0, H + 0.04, 0.05]} scale={[1.1, 0.7, 1]} />
        <group ref={item} position={[0, H + SCENE.float.height, 0]} visible={!away} onPointerOver={onOver} onPointerOut={onOut} onClick={onClick}>
          <ItemMesh kind={exhibit.kind} canvas={exhibit.canvas} model={exhibit.model} opacity={exhibit.future ? 0.8 : 1} />
          {exhibit.future && <FutureEffect height={top} seed={exhibit.year} reduced={reduced} />}
          <mesh name="item-hit" material={m.hit} position={[0, top / 2, 0]}>
            <cylinderGeometry args={[0.62, 0.62, top + 0.3, 12]} />
          </mesh>
          <mesh ref={glow} material={m.glow} position={[0, -0.06, 0]} rotation-x={-Math.PI / 2}>
            <planeGeometry args={[0.9, 0.9]} />
          </mesh>
          <group ref={sparks}>
            {SPARKS.map(([sx, sy]) => (
              <mesh key={sx} material={m.spark} position={[sx, sy, 0.1]}>
                <sphereGeometry args={[0.018, 8, 8]} />
              </mesh>
            ))}
          </group>
        </group>
        {hovered && <HoverOrbit y={H + SCENE.float.height + top / 2} reduced={reduced} />}
        {away && (
          <mesh material={m.ice} position={[0, H + SCENE.float.height, 0]} rotation-x={-Math.PI / 2}>
            <circleGeometry args={[0.45, 32]} />
          </mesh>
        )}
      </group>
    </group>
  );
}
