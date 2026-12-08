import { SCENE } from '@/lib/scene/config';
import { createStore } from '@/lib/store';

export type Tier = 'desktop' | 'mobile';

export interface Quality {
  tier: Tier;
  /** Highest device pixel ratio the canvas may render at; the performance monitor may lower it down to 1. */
  dprMax: number;
  /** The soft volumetric beam of the arrival (desktop only). */
  beam: boolean;
  /** Real glass transmission for the final prism; a cheaper look-alike otherwise. */
  transmission: boolean;
  /** Labels shown at once (the label layer reads it). */
  maxLabels: number;
}

export interface Device {
  coarsePointer: boolean;
  width: number;
  height: number;
  /** Set once the performance monitor has given up on the full quality. */
  weakGpu?: boolean;
}

/** Mobile tier for touch screens, small viewports and weak GPUs (design amendment 3). */
export function qualityFor({ coarsePointer, width, height, weakGpu = false }: Device): Quality {
  const small = Math.min(width, height) < 600;
  if (coarsePointer || small || weakGpu) {
    return { tier: 'mobile', dprMax: SCENE.render.dprMobile, beam: false, transmission: false, maxLabels: 2 };
  }
  return { tier: 'desktop', dprMax: SCENE.render.dprDesktop, beam: true, transmission: true, maxLabels: 6 };
}

/** Reads the device from the browser; a server render counts as desktop. */
export function detectDevice(win: Window | null = typeof window === 'undefined' ? null : window): Device {
  if (!win) return { coarsePointer: false, width: 1440, height: 900 };
  const coarse = typeof win.matchMedia === 'function' && win.matchMedia('(pointer: coarse)').matches;
  return { coarsePointer: coarse, width: win.innerWidth, height: win.innerHeight };
}

/** The current quality tier, for every part of the scene that scales with it. */
export const qualityStore = createStore<Quality>(qualityFor(detectDevice()));

/**
 * Device pixel ratio from the performance monitor's factor (0 = struggling, 1 = smooth), in steps of 0.25 so the
 * canvas is not resized for tiny changes.
 */
export function dprFor(factor: number, dprMax: number): number {
  const f = Math.min(1, Math.max(0, factor));
  return Math.max(1, Math.round((1 + (dprMax - 1) * f) * 4) / 4);
}
