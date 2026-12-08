'use client';

import { Canvas } from '@react-three/fiber';
import type { ReactNode } from 'react';
import * as THREE from 'three';
import { SCENE } from '@/lib/scene/config';
import { CameraRig } from './CameraRig';
import { EntranceMat } from './EntranceMat';
import { Exhibits } from './Exhibits';
import { FinalSpot } from './FinalSpot';
import { Lights } from './Lights';
import { LookSetup } from './look/LookSetup';
import { qualityStore } from './look/quality';
import { QuartzFloor } from './QuartzFloor';
import { Road } from './Road';
import { Sky } from './Sky';

/** Canvas settings of the museum: neutral tone mapping (keeps the brand colours, rolls off highlights), sRGB output. */
export const GL_OPTIONS = {
  antialias: true,
  toneMapping: THREE.NeutralToneMapping,
  toneMappingExposure: SCENE.render.exposure,
  outputColorSpace: THREE.SRGBColorSpace,
  powerPreference: 'high-performance',
} as const;

/** The open-air museum: everything 3D lives under this canvas. */
export default function Scene({ children }: Readonly<{ children?: ReactNode }>) {
  return (
    <Canvas
      dpr={[1, qualityStore.get().dprMax]}
      camera={{ fov: SCENE.vfovLandscapeDeg, near: SCENE.render.near, far: SCENE.render.far, position: [0, 0, 3.12] }}
      gl={GL_OPTIONS}
      // Pointer from screen coordinates: the exhibit labels are HTML over the canvas, and offsets relative to them miss.
      eventPrefix="client"
      onCreated={({ gl }) => {
        gl.localClippingEnabled = true;
      }}
    >
      <fog attach="fog" args={[SCENE.fog.color, SCENE.fog.near, SCENE.fog.far]} />
      <LookSetup />
      <CameraRig />
      <Lights />
      <Sky />
      <QuartzFloor />
      <EntranceMat />
      <Road />
      <Exhibits />
      <FinalSpot />
      {children}
    </Canvas>
  );
}
