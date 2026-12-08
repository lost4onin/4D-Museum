import * as THREE from 'three';

let cached: THREE.CanvasTexture | null = null;

/** A soft contact shadow for a square plinth: dark under it, fading out a little beyond its edges. */
export function contactShadowTexture(): THREE.CanvasTexture {
  if (cached) return cached;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx?.createImageData(size, size);
  if (ctx && img?.data) {
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        // Rounded-square distance (superellipse), 0 at the centre, 1 at the texture's edge.
        const u = Math.abs((x + 0.5) / size - 0.5) * 2;
        const v = Math.abs((y + 0.5) / size - 0.5) * 2;
        const d = Math.pow(Math.pow(u, 4) + Math.pow(v, 4), 0.25);
        const a = Math.max(0, Math.min(1, (1 - d) / 0.55));
        const i = (y * size + x) * 4;
        img.data[i] = 11;
        img.data[i + 1] = 20;
        img.data[i + 2] = 51;
        img.data[i + 3] = Math.round(255 * a * a);
      }
    }
    ctx.putImageData(img, 0, 0);
  }
  cached = new THREE.CanvasTexture(canvas);
  cached.colorSpace = THREE.SRGBColorSpace;
  return cached;
}
