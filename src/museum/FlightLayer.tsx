'use client';

import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, type RefObject } from 'react';
import * as THREE from 'three';
import { EXHIBITS } from '@/content/exhibits';
import { flightPose, flightT, vitrineAnchor, type Pose, type Vec3 } from '@/lib/exhibit/flight';
import { SCENE } from '@/lib/scene/config';
import { hoverAngle } from '@/lib/scene/motion';
import { flightStore, reducedMotion, spinStore, useStore, viewportStore } from '@/ui/stores';
import { camD } from './CameraRig';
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
 * A transparent canvas above the exhibit panel that draws the clicked item while it flies into the vitrine, rests
 * there and flies back. It copies the main camera so the flight starts exactly on the column.
 */
export default function FlightLayer({ vitrineRef }: Props) {
  return (
    <div className="flight-layer" aria-hidden="true">
      <Canvas flat dpr={[1, 1.5]} gl={{ alpha: true }} style={{ pointerEvents: 'none' }} camera={{ fov: SCENE.vfovLandscapeDeg, near: 0.05, far: 200 }}>
        <hemisphereLight args={['#FFFFFF', '#DCE9EE', 2.6]} />
        <directionalLight position={[4, 10, 12]} intensity={0.9} />
        <FlyingCopy vitrineRef={vitrineRef} />
      </Canvas>
    </div>
  );
}
