import * as THREE from 'three';

/** The colour everything sinks toward when the museum goes dark on arrival. */
export const NIGHT = new THREE.Color('#03060F');

/** Light left at darkness `dark` (0 = dusk, 1 = black), in linear light: the screen then looks `dark` darker. */
export function litFactor(dark: number): number {
  const d = Math.min(1, Math.max(0, dark));
  return Math.pow(1 - d, 2.2);
}

/**
 * The one darkening rule of the scene: sky stops, haze, sun glow and fog are all dimmed through it, so they stay the
 * same colour where they meet and no band appears at the horizon. Writes into `out` and returns it.
 */
export function dimColor(out: THREE.Color, base: THREE.Color, dark: number): THREE.Color {
  return out.copy(NIGHT).lerp(base, litFactor(dark));
}
