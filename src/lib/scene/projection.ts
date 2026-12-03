import { SCENE } from './config';

const RAD = Math.PI / 180;

export interface RoadPoint {
  x: number;
  y: number;
  d: number;
}

export interface ScreenPoint {
  x: number;
  y: number;
}

export interface ViewportScene {
  aspect: number;
  vfov: number;
  hfov: number;
  f: number;
  hinge: number;
  roadHW: number;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Road distance to Three.js Z (the camera looks toward −Z). */
export const toThreeZ = (d: number): number => -d;

/** 60° on landscape; widened on portrait so the horizontal FOV stays ≥ minHfovDeg. */
export function vfovForAspect(aspect: number): number {
  const needed = (2 * Math.atan(Math.tan((SCENE.minHfovDeg / 2) * RAD) / aspect)) / RAD;
  return Math.max(SCENE.vfovLandscapeDeg, needed);
}

export function hfovDeg(vfovDeg: number, aspect: number): number {
  return (2 * Math.atan(Math.tan((vfovDeg / 2) * RAD) * aspect)) / RAD;
}

/** Focal length in CSS px: also the CSS `perspective` that matches the camera. */
export function focalPx(viewportH: number, vfovDeg: number): number {
  return viewportH / 2 / Math.tan((vfovDeg / 2) * RAD);
}

/** Distance from the eye to where the screen's bottom edge meets the floor. */
export function hingeDistance(vfovDeg: number): number {
  return SCENE.eyeHeight / Math.tan((vfovDeg / 2) * RAD);
}

/** The landing's half-width once it lies flat, so it lands between the gold borders. */
export function roadHalfWidth(w: number, h: number): number {
  const aspect = w / h;
  const vfov = vfovForAspect(aspect);
  const hw = hingeDistance(vfov) * Math.tan((hfovDeg(vfov, aspect) / 2) * RAD);
  return clamp(hw, SCENE.road.hwMin, SCENE.road.hwMax);
}

export function viewportScene(w: number, h: number): ViewportScene {
  const aspect = w / h;
  const vfov = vfovForAspect(aspect);
  return {
    aspect,
    vfov,
    hfov: hfovDeg(vfov, aspect),
    f: focalPx(h, vfov),
    hinge: hingeDistance(vfov),
    roadHW: roadHalfWidth(w, h),
  };
}

export function projectToScreen(
  p: RoadPoint,
  camD: number,
  f: number,
  w: number,
  h: number,
): ScreenPoint | null {
  const r = p.d - camD;
  if (r <= 0) return null;
  return { x: w / 2 + (f * p.x) / r, y: h / 2 - (f * p.y) / r };
}

/** The world point at distance r in front of the camera that projects to (px, py). */
export function screenToWorld(
  px: number,
  py: number,
  r: number,
  camD: number,
  f: number,
  w: number,
  h: number,
): RoadPoint {
  return { x: ((px - w / 2) * r) / f, y: (-(py - h / 2) * r) / f, d: camD + r };
}
