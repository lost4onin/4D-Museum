import * as THREE from 'three';

/** The four shared item materials, plus one emissive signal (lights that glow on their own). */
export type Role = 'porcelain' | 'gold' | 'ice' | 'lacquer' | 'glow';

export const ROLES: readonly Role[] = ['porcelain', 'gold', 'ice', 'lacquer', 'glow'];

const isRole = (v: unknown): v is Role => typeof v === 'string' && (ROLES as readonly string[]).includes(v);

/** The role of a colour when a model does not name it: warm saturated → gold, dark → lacquer, cool light → ice. */
export function roleForColor(color: THREE.Color): Role {
  const hsl = { h: 0, s: 0, l: 0 };
  color.getHSL(hsl, THREE.SRGBColorSpace);
  const hue = hsl.h * 360;
  if (hsl.l < 0.22) return 'lacquer';
  if (hsl.s > 0.45 && hue >= 25 && hue <= 60) return 'gold';
  if (hsl.s > 0.3 && hue >= 170 && hue <= 230) return 'ice';
  return 'porcelain';
}

/** The role a model material plays: the one it names in `userData.role`, otherwise guessed from its colour. */
export function roleOf(material: THREE.Material): Role {
  const named = material.userData?.role;
  if (isRole(named)) return named;
  if (material instanceof THREE.MeshBasicMaterial) return 'glow';
  const color = (material as THREE.MeshStandardMaterial).color;
  if (material.transparent && material.opacity < 0.7) return 'ice';
  return color instanceof THREE.Color ? roleForColor(color) : 'porcelain';
}
