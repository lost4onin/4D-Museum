'use client';

import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import * as THREE from 'three';
import { EXHIBITS } from '@/content/exhibits';
import { flightPose, flightT, vitrineAnchor, type Pose, type Vec3 } from '@/lib/exhibit/flight';
import { SCENE } from '@/lib/scene/config';
import { hoverAngle } from '@/lib/scene/motion';
import { flightStore, hoverStore, reducedMotion, spinStore, useStore, viewportStore } from '@/ui/stores';
import { camD, mainRenderer } from './CameraRig';
import { LookSetup } from './look/LookSetup';
import { qualityStore } from './look/quality';
import { LIGHT_BASE } from './Lights';
import { GL_OPTIONS } from './Scene';
import { ITEM_TOP, ItemMesh } from './ItemMesh';
import { itemRefs, sceneRefs } from './registry';

type Props = Readonly<{ vitrineRef: RefObject<HTMLDivElement | null> }>;
/** The item's spot on its column, in world coordinates. */
function columnPoint(id: string): Vec3 | null {
  const obj = itemRefs.get(id);
  if (!obj) return null;
  const w = obj.getWorldPosition(new THREE.Vector3());
  return { x: w.x, y: w.y, z: w.z };
}

/** Read every frame, so a resize while the panel is open moves the target with the vitrine. */
function anchorFor(el: HTMLElement | null, cam: THREE.Camera) {
  if (!el) return null;
  const r = el.getBoundingClientRect();
  const rect = { left: r.left, top: r.top, width: r.width, height: r.height };
  return vitrineAnchor(rect, camD(cam), viewportStore.get().f, window.innerWidth, window.innerHeight);
}

function copyCamera(target: THREE.PerspectiveCamera, from: THREE.PerspectiveCamera) {
  target.position.copy(from.position);
  target.quaternion.copy(from.quaternion);
  if (target.fov !== from.fov) {
    target.fov = from.fov;
    target.updateProjectionMatrix();
  }
}

/** The clicked item's copy: it flies from its column into the vitrine, rests there turning, and flies back. */
export function FlyingCopy({ vitrineRef }: Props) {
  const flight = useStore(flightStore);
  const group = useRef<THREE.Group>(null);
  const last = useRef<Pose | null>(null);
  const leaveFrom = useRef<Pose | null>(null);
  const reduced = useMemo(() => reducedMotion(), []);
  const camera = useThree((s) => s.camera);
  const exhibit = flight.status === 'idle' ? undefined : EXHIBITS.find((e) => e.id === flight.id);

  // Closing mid-flight flies back from wherever the copy is.
  useEffect(() => {
    if (flight.status === 'flyingOut') leaveFrom.current = last.current;
    if (flight.status === 'idle') last.current = null;
  }, [flight.status]);

  useFrame((state) => {
    const g = group.current;
    const main = sceneRefs.camera;
    if (!g || !exhibit || flight.status === 'idle') return;
    if (main && camera instanceof THREE.PerspectiveCamera) copyCamera(camera, main);
    const anchor = anchorFor(vitrineRef.current, main ?? camera);
    const column = columnPoint(exhibit.id);
    if (!anchor || !column) return;
    const vitrine = { p: anchor.point, s: anchor.heightM / ITEM_TOP[exhibit.kind] };
    const t = flightT(performance.now() - flight.startedAt);
    const pose = flightPose(flight.status, t, column, vitrine, leaveFrom.current ?? vitrine);
    last.current = pose;
    g.position.set(pose.p.x, pose.p.y, pose.p.z);
    g.scale.setScalar(pose.s);
    const turning = flight.status === 'open' && !reduced;
    g.rotation.y = (turning ? hoverAngle(state.clock.elapsedTime) : 0) + spinStore.get();
  });

  if (!exhibit) return null;
  return (
    <group ref={group}>
      <ItemMesh kind={exhibit.kind} canvas={exhibit.canvas} model={exhibit.model} opacity={exhibit.future ? 0.8 : 1} />
    </group>
  );
}

/**
 * Keeps `window.__museumDebug()` (dev only) on the main canvas: this canvas's own look setup would otherwise replace it.
 * It adds this canvas's draw calls as `flightCalls`.
 */
function MainDebugProbe() {
  const gl = useThree((s) => s.gl);
  useEffect(() => {
    if (process.env.NODE_ENV === 'production') return;
    const w = window as unknown as { __museumDebug?: () => unknown };
    w.__museumDebug = () => {
      const main = mainRenderer.gl;
      return {
        calls: main?.info.render.calls ?? 0,
        triangles: main?.info.render.triangles ?? 0,
        programs: main?.info.programs?.length ?? 0,
        dpr: main?.getPixelRatio() ?? 0,
        tier: qualityStore.get().tier,
        flightCalls: gl.info.render.calls,
      };
    };
  }, [gl]);
  return null;
}

/**
 * The flight canvas is a second WebGL context with its own environment bake: it is only created once a visitor first
 * hovers an exhibit or a flight starts, not at page load (the bake and the shader compile would compete with the
 * museum's first frames). A flight never starts without a hover or a click, and a click arms it at once.
 */
function useArmed(): boolean {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (armed) return;
    const check = () => {
      if (hoverStore.get() !== null || flightStore.get().status !== 'idle') setArmed(true);
    };
    check();
    const offs = [hoverStore.subscribe(check), flightStore.subscribe(check)];
    return () => offs.forEach((off) => off());
  }, [armed]);
  return armed;
}

/**
 * A transparent canvas above the exhibit panel that draws the clicked item while it flies into the vitrine, rests
 * there and flies back. It has the museum's look (tone mapping, dusk environment, the same lights) and copies the main
 * camera so the flight starts exactly on the column. Idle, it stops rendering.
 */
export default function FlightLayer({ vitrineRef }: Props) {
  const idle = useStore(flightStore).status === 'idle';
  const armed = useArmed();
  if (!armed) return <div className="flight-layer" aria-hidden="true" />;
  return (
    <div className="flight-layer" aria-hidden="true">
      <Canvas
        frameloop={idle ? 'demand' : 'always'}
        dpr={[1, qualityStore.get().dprMax]}
        gl={{ ...GL_OPTIONS, alpha: true }}
        style={{ pointerEvents: 'none' }}
        camera={{ fov: SCENE.vfovLandscapeDeg, near: 0.05, far: 200 }}
      >
        <LookSetup adaptive={false} />
        <MainDebugProbe />
        <hemisphereLight args={['#DDEBFF', '#E9E4DA', LIGHT_BASE.hemi]} />
        <directionalLight color="#FFE6C4" position={[-6, 9, -5]} intensity={LIGHT_BASE.dir} />
        <directionalLight color="#E4F0FF" position={[4, 5, 10]} intensity={LIGHT_BASE.fill} />
        <FlyingCopy vitrineRef={vitrineRef} />
      </Canvas>
    </div>
  );
}
