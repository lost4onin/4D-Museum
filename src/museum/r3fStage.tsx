import { act, advance, createRoot, type RootState } from '@react-three/fiber';
import type { ReactNode } from 'react';
import * as THREE from 'three';

/** A mounted R3F tree: its live state, one frame at t seconds, and its removal. */
export type Stage = {
  host: HTMLElement;
  state: () => RootState;
  frame: (t: number) => Promise<void>;
  unmount: () => Promise<void>;
};

export type StageOptions = { camera?: THREE.PerspectiveCamera | THREE.OrthographicCamera; width?: number; height?: number };

const mounted: Stage[] = [];

/**
 * Mounts R3F children on a real scene graph with a renderer that draws nothing, for tests. The frame loop never runs on
 * its own: `frame(t)` runs one frame at t seconds.
 */
export async function stage(
  node: ReactNode,
  { camera = new THREE.PerspectiveCamera(), width = 1440, height = 900 }: StageOptions = {},
): Promise<Stage> {
  const host = document.body.appendChild(document.createElement('div'));
  const canvas = host.appendChild(document.createElement('canvas'));
  const gl = { domElement: canvas, render: () => {}, setSize: () => {}, setPixelRatio: () => {} } as unknown as THREE.WebGLRenderer;
  const root = createRoot(canvas);
  await root.configure({ gl, camera, frameloop: 'never', dpr: 1, size: { width, height, top: 0, left: 0 } });
  let store!: ReturnType<typeof root.render>;
  await act(async () => {
    store = root.render(node);
  });
  const s: Stage = {
    host,
    state: () => store.getState(),
    frame: (t) => act(async () => advance(t, true, store.getState())),
    unmount: () => act(async () => root.unmount()),
  };
  mounted.push(s);
  return s;
}

/** Unmounts every stage still mounted; call it after each test. */
export async function unmountStages() {
  for (const s of mounted.splice(0)) await s.unmount();
}
