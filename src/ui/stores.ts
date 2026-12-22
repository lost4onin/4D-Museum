import { useSyncExternalStore } from 'react';
import type { DirectionalLight, HemisphereLight } from 'three';
import { flightReducer, type FlightEvent, type FlightState } from '@/lib/exhibit/flight';
import { viewportScene, type ViewportScene } from '@/lib/scene/projection';
import { createStore, type Store } from '@/lib/store';

/** Scroll progress p in [0, 1], written by the page, read by the DOM layers and the render loop. */
export const scrollStore = createStore({ p: 0 });

/** Camera FOV, focal length, hinge and road width for the current viewport. */
export const viewportStore = createStore<ViewportScene>(viewportScene(1440, 900));

/** The scene's ambient lights, dimmed on arrival at the final item. */
export const lightsStore = createStore<{ hemi: HemisphereLight | null; dir: DirectionalLight | null }>({
  hemi: null,
  dir: null,
});

/** Id of the exhibit under the pointer, if any. */
export const hoverStore = createStore<string | null>(null);

/** Extra turn (radians) given to the item in the vitrine by dragging or the arrow keys. */
export const spinStore = createStore(0);

/** The clicked exhibit's flight into the panel's vitrine (one at a time). */
export const flightStore = createStore<FlightState>({ status: 'idle' });

export function reducedMotion(win: Window | undefined = typeof window === 'undefined' ? undefined : window): boolean {
  if (!win || typeof win.matchMedia !== 'function') return false;
  return win.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Subscribe a React component to a store. */
export function useStore<T>(store: Store<T>): T {
  return useSyncExternalStore(store.subscribe, store.get, store.get);
}

/** Applies a flight event, honouring the visitor's reduced-motion preference. */
export function dispatchFlight(e: FlightEvent, win?: Window) {
  const reduced = reducedMotion(win);
  flightStore.set((s) => flightReducer(s, e, reduced));
}

/** Set when the main canvas has drawn its first frame (ms since navigation start); the loading card shows until then. */
export const sceneReadyStore = createStore<{ ready: boolean; firstFrameMs: number | null }>({ ready: false, firstFrameMs: null });
