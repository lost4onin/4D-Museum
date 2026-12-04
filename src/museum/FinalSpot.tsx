'use client';

import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { SCENE } from '@/lib/scene/config';
import { darknessAt, darknessTarget } from '@/lib/scene/motion';
import { toThreeZ } from '@/lib/scene/projection';
import { lightsStore, reducedMotion, scrollStore } from '@/ui/stores';
import { camD } from './CameraRig';
import { HintPlaque } from './HintPlaque';
import { ITEM_TOP } from './ItemMesh';
import { LIGHT_BASE } from './Lights';
import { skyUniforms } from './Sky';
import { poolTexture } from './textures';

const NIGHT = new THREE.Color('#03060F');
const DAY = new THREE.Color(SCENE.fog.color);
const Z = toThreeZ(SCENE.exhibits.finalD);
const COLUMN_TOP = SCENE.floorY + SCENE.column.height;
/** The spotlight hangs 6 m above the column and opens 0.28 rad: its cone reaches the floor this wide. */
const SPOT_Y = COLUMN_TOP + 6;
const ANGLE = 0.28;
const BEAM_H = SPOT_Y - SCENE.floorY;
const BEAM_R = Math.tan(ANGLE) * BEAM_H;
const SPOT_PEAK = 90;
/** A soft light just in front of the column, so its shaft and the lens read under a light from straight above. */
const FILL_PEAK = 6;
const LENS_MID = COLUMN_TOP + SCENE.float.height + ITEM_TOP.lens / 2;

type Dark = { value: number; from: number; target: number; since: number };

/**
 * Dims the lights and the sky, and closes the fog in towards night, by `dark` (0 = dusk, 1 = black). `dark` is how much
 * darker the screen looks, as the sky shader applies it; lights and fog work in linear light, hence the 2.2 power.
 */
function applyDarkness(dark: number, fog: THREE.Fog | null) {
  const lit = Math.pow(1 - dark, 2.2);
  const { hemi, dir } = lightsStore.get();
  if (hemi) hemi.intensity = LIGHT_BASE.hemi * lit;
  if (dir) dir.intensity = LIGHT_BASE.dir * lit;
  skyUniforms.uDim.value = dark;
  if (!fog) return;
  fog.color.copy(NIGHT).lerp(DAY, lit);
  fog.near = SCENE.fog.near * (1 - 0.4 * dark);
  fog.far = SCENE.fog.far * (1 - 0.4 * dark);
}

/**
 * The arrival: once the visitor reaches the end of the road, the museum goes dark over 1.2 s and the final item stands
 * alone under one white spotlight, with its visible cone, a bright pool on the floor, and the hint plaque.
 */
export function FinalSpot() {
  const dark = useRef<Dark>({ value: 0, from: 0, target: 0, since: 0 });
  const spot = useRef<THREE.SpotLight>(null);
  const fill = useRef<THREE.PointLight>(null);
  const beam = useRef<THREE.Mesh>(null);
  const pool = useRef<THREE.Mesh>(null);
  const plaqueOn = useRef(false);
  const [plaque, setPlaque] = useState(false);
  const reduced = useMemo(() => reducedMotion(), []);
  const aim = useMemo(() => new THREE.Object3D(), []);
  const m = useMemo(
    () => ({
      beam: new THREE.MeshBasicMaterial({
        color: '#FFFFFF',
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        fog: false,
      }),
      pool: new THREE.MeshBasicMaterial({
        map: poolTexture(),
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -4,
      }),
    }),
    [],
  );

  useEffect(
    () => () => {
      skyUniforms.uDim.value = 0;
    },
    [],
  );

  useFrame((state) => {
    const d = dark.current;
    const t = state.clock.elapsedTime;
    const goal = darknessTarget(scrollStore.get().p, SCENE.exhibits.finalD - camD(state.camera));
    if (goal !== d.target) {
      d.from = d.value;
      d.target = goal;
      d.since = t;
    }
    d.value = darknessAt(d.from, d.target, t - d.since, reduced);
    applyDarkness(d.value, state.scene.fog instanceof THREE.Fog ? state.scene.fog : null);
    if (spot.current) spot.current.intensity = SPOT_PEAK * d.value;
    if (fill.current) fill.current.intensity = FILL_PEAK * d.value;
    if (beam.current) (beam.current.material as THREE.MeshBasicMaterial).opacity = 0.12 * d.value;
    if (pool.current) (pool.current.material as THREE.MeshBasicMaterial).opacity = 0.85 * d.value;
    const show = d.value > 0.5;
    if (show !== plaqueOn.current) {
      plaqueOn.current = show;
      setPlaque(show);
    }
  });

  return (
    <group>
      <primitive object={aim} position={[0, COLUMN_TOP, Z]} />
      <spotLight ref={spot} position={[0, SPOT_Y, Z]} target={aim} angle={ANGLE} penumbra={0.4} decay={1.5} intensity={0} />
      <pointLight ref={fill} position={[0, COLUMN_TOP, Z + 2.5]} distance={6} decay={2} intensity={0} />
      <mesh ref={beam} name="spot-beam" material={m.beam} position={[0, (SPOT_Y + SCENE.floorY) / 2, Z]} renderOrder={20}>
        <coneGeometry args={[BEAM_R, BEAM_H, 48, 1, true]} />
      </mesh>
      <mesh ref={pool} name="spot-pool" material={m.pool} position={[0, SCENE.floorY + 0.02, Z]} rotation-x={-Math.PI / 2} renderOrder={5}>
        <circleGeometry args={[BEAM_R * 1.1, 48]} />
      </mesh>
      {plaque && <HintPlaque position={[1.2, LENS_MID, Z]} />}
    </group>
  );
}
