'use client';

import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { SCENE } from '@/lib/scene/config';
import { darknessTarget } from '@/lib/scene/motion';
import { toThreeZ } from '@/lib/scene/projection';
import { lightsStore, reducedMotion, scrollStore } from '@/ui/stores';
import { camD } from './CameraRig';
import { HintPlaque } from './HintPlaque';
import { ITEM_TOP } from './ItemMesh';
import { LIGHT_BASE, lookLights } from './Lights';
import { easedDarkness, spotLevel } from './look/arrival';
import { dimColor, litFactor } from './look/dim';
import { qualityStore } from './look/quality';
import { gold } from './materials';
import { skyUniforms } from './Sky';

const DAY = new THREE.Color(SCENE.fog.color);
const Z = toThreeZ(SCENE.exhibits.finalD);
const COLUMN_TOP = SCENE.floorY + SCENE.column.height;
/** The spotlight hangs 6 m above the column and opens 0.26 rad: its cone reaches the floor this wide. */
const SPOT_Y = COLUMN_TOP + 6;
const ANGLE = 0.26;
const BEAM_H = SPOT_Y - SCENE.floorY;
const BEAM_R = Math.tan(ANGLE) * BEAM_H;
const SPOT_PEAK = 60;
/** Ice rim light from behind the column: its edges glow and the marble keeps its form against the dark. */
const RIM_PEAK = 30;
/** A soft light just in front of the work, so the prism reads under a light from straight above. */
const FILL_PEAK = 5;
const LENS_MID = COLUMN_TOP + SCENE.float.height + ITEM_TOP.lens / 2;

type Cue = { dark: number; spot: number; from: number; target: number; spotFrom: number; since: number };

/**
 * Dims the lights and the fog by `dark` (0 = dusk, 1 = black) through the scene's one darkening rule (`dimColor`):
 * `dark` is how much darker the screen looks; lights and fog work in linear light, hence the 2.2 power inside it.
 * The sky reads the same `dark` from `skyUniforms.uDim` and dims its stops with the same rule.
 */
function applyDarkness(dark: number, fog: THREE.Fog | null) {
  const lit = litFactor(dark);
  const { hemi, dir } = lightsStore.get();
  if (hemi) hemi.intensity = LIGHT_BASE.hemi * lit;
  if (dir) dir.intensity = LIGHT_BASE.dir * lit;
  if (lookLights.fill) lookLights.fill.intensity = LIGHT_BASE.fill * lit;
  skyUniforms.uDim.value = dark;
  if (!fog) return;
  dimColor(fog.color, DAY, dark);
  fog.near = SCENE.fog.near * (1 - 0.4 * dark);
  fog.far = SCENE.fog.far * (1 - 0.4 * dark);
}

const beamVertex = /* glsl */ `
varying vec3 vNormalV; varying vec3 vViewV; varying float vH; varying vec3 vLocal; varying float vDist;
void main() {
  vLocal = position;
  vH = position.y / ${BEAM_H.toFixed(3)} + 0.5;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vNormalV = normalize(normalMatrix * normal);
  vViewV = normalize(-mv.xyz);
  vDist = -mv.z;
  gl_Position = projectionMatrix * mv;
}`;

/** A soft volumetric-looking cone: thin at its silhouette, denser in its core, fading toward the floor and near the eye, with slow dust. */
const beamFragment = /* glsl */ `
uniform float uLevel; uniform float uTime; uniform vec3 uColor;
varying vec3 vNormalV; varying vec3 vViewV; varying float vH; varying vec3 vLocal; varying float vDist;
float hash(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
float noise(vec3 p) {
  vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
void main() {
  float facing = abs(dot(normalize(vNormalV), normalize(vViewV)));
  float core = pow(facing, 1.5);
  float fall = mix(0.18, 1.0, smoothstep(0.0, 1.0, vH));
  float dust = 0.75 + 0.5 * noise(vLocal * 3.0 + vec3(0.0, -uTime * 0.05, 0.0));
  float near = smoothstep(2.0, 6.0, vDist);
  float a = core * fall * dust * near * 0.075 * uLevel;
  gl_FragColor = vec4(uColor * a, 1.0);
}`;

/**
 * The arrival, staged as theatre: once the visitor reaches the end of the road the museum dims over 1.8 s (ease
 * in-out); a beat later one warm-white spot opens on the final work, with a soft beam, an ice rim light behind its
 * column and a thin gold ring at its foot. No coloured pool: the crimson road just reads brighter under the light.
 * With reduced motion everything switches at once.
 */
export function FinalSpot() {
  const cue = useRef<Cue>({ dark: 0, spot: 0, from: 0, target: 0, spotFrom: 0, since: 0 });
  const spot = useRef<THREE.SpotLight>(null);
  const rim = useRef<THREE.SpotLight>(null);
  const fill = useRef<THREE.PointLight>(null);
  const ring = useRef<THREE.Mesh>(null);
  const beam = useRef<THREE.Mesh>(null);
  const plaqueOn = useRef(false);
  const [plaque, setPlaque] = useState(false);
  const reduced = useMemo(() => reducedMotion(), []);
  const withBeam = useMemo(() => qualityStore.get().beam, []);
  const aim = useMemo(() => new THREE.Object3D(), []);
  const rimAim = useMemo(() => new THREE.Object3D(), []);
  const m = useMemo(
    () => ({
      beam: new THREE.ShaderMaterial({
        vertexShader: beamVertex,
        fragmentShader: beamFragment,
        uniforms: { uLevel: { value: 0 }, uTime: { value: 0 }, uColor: { value: new THREE.Color('#FFF4E0') } },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        toneMapped: false,
      }),
      ring: gold(),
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
    const c = cue.current;
    const t = state.clock.elapsedTime;
    const goal = darknessTarget(scrollStore.get().p, SCENE.exhibits.finalD - camD(state.camera));
    if (goal !== c.target) {
      c.from = c.dark;
      c.spotFrom = c.spot;
      c.target = goal;
      c.since = t;
    }
    c.dark = easedDarkness(c.from, c.target, t - c.since, reduced);
    c.spot = spotLevel(c.spotFrom, c.from, c.target, t - c.since, reduced);
    applyDarkness(c.dark, state.scene.fog instanceof THREE.Fog ? state.scene.fog : null);
    if (spot.current) spot.current.intensity = SPOT_PEAK * c.spot;
    if (rim.current) rim.current.intensity = RIM_PEAK * c.spot;
    if (fill.current) fill.current.intensity = FILL_PEAK * c.spot;
    const beamUniforms = (beam.current?.material as THREE.ShaderMaterial | undefined)?.uniforms;
    if (beamUniforms) {
      beamUniforms.uLevel.value = c.spot;
      beamUniforms.uTime.value = reduced ? 0 : t;
    }
    if (ring.current) ring.current.visible = c.spot > 0.01;
    const show = c.spot > 0.5;
    if (show !== plaqueOn.current) {
      plaqueOn.current = show;
      setPlaque(show);
    }
  });

  return (
    <group>
      <primitive object={aim} position={[0, COLUMN_TOP, Z]} />
      <primitive object={rimAim} position={[0, SCENE.floorY + 1.4, Z]} />
      <spotLight ref={spot} color="#FFF1DC" position={[0, SPOT_Y, Z]} target={aim} angle={ANGLE} penumbra={0.55} decay={1} intensity={0} />
      <spotLight ref={rim} color="#CFEFFA" position={[0, COLUMN_TOP + 2.5, Z - 3.5]} target={rimAim} angle={0.45} penumbra={0.8} decay={1} intensity={0} />
      <pointLight ref={fill} color="#FFF4E6" position={[0, COLUMN_TOP + 0.8, Z + 2.5]} distance={6} decay={2} intensity={0} />
      {withBeam && (
        <mesh ref={beam} name="spot-beam" material={m.beam} position={[0, (SPOT_Y + SCENE.floorY) / 2, Z]} renderOrder={20}>
          <coneGeometry args={[BEAM_R, BEAM_H, 48, 1, true]} />
        </mesh>
      )}
      <mesh ref={ring} name="spot-ring" material={m.ring} position={[0, SCENE.floorY + 0.012, Z]} rotation-x={-Math.PI / 2} visible={false}>
        <torusGeometry args={[0.72, 0.008, 4, 64]} />
      </mesh>
      {plaque && <HintPlaque position={[1.2, LENS_MID, Z]} />}
    </group>
  );
}
