'use client';

import { Canvas } from '@react-three/fiber';
import type { ReactNode } from 'react';
import { SCENE } from '@/lib/scene/config';
import { CameraRig } from './CameraRig';
import { EntranceMat } from './EntranceMat';
import { Exhibits } from './Exhibits';
import { FinalSpot } from './FinalSpot';
import { Lights } from './Lights';
import { QuartzFloor } from './QuartzFloor';
import { Road } from './Road';
import { Sky } from './Sky';

/** The open-air museum: everything 3D lives under this canvas. */
export default function Scene({ children }: Readonly<{ children?: ReactNode }>) {
  return (
    <Canvas
      flat
      dpr={[1, 1.5]}
      camera={{ fov: SCENE.vfovLandscapeDeg, near: 0.1, far: 300, position: [0, 0, 3.12] }}
      gl={{ antialias: true }}
      // Pointer from screen coordinates: the exhibit labels are HTML over the canvas, and offsets relative to them miss.
      eventPrefix="client"
      onCreated={({ gl }) => {
        gl.localClippingEnabled = true;
      }}
    >
      <fog attach="fog" args={[SCENE.fog.color, SCENE.fog.near, SCENE.fog.far]} />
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
