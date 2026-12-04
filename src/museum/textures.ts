import * as THREE from 'three';
import { seeded } from '@/lib/random';

const TILE_PX = 256;
const TILES = 4;

function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  if (!g) throw new Error('2D canvas unavailable');
  return { c, g };
}

function finish(c: HTMLCanvasElement, repeat = true) {
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  if (repeat) tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/** 4×4 quartz blocks (one block = 1.5 m): bevelled inset, navy seams at 9 %, a few faint grey veins. */
export function quartzTexture(): THREE.CanvasTexture {
  const size = TILE_PX * TILES;
  const { c, g } = canvas(size, size);
  const rnd = seeded(2046);
  g.fillStyle = '#E9E7E2';
  g.fillRect(0, 0, size, size);
  for (let i = 0; i < TILES; i++) {
    for (let j = 0; j < TILES; j++) {
      const x = i * TILE_PX;
      const y = j * TILE_PX;
      const inset = TILE_PX * 0.07;
      g.fillStyle = '#F4F2EE';
      g.fillRect(x + 3, y + 3, TILE_PX - 6, TILE_PX - 6);
      g.fillStyle = '#FBFAF7';
      g.fillRect(x + inset, y + inset, TILE_PX - 2 * inset, TILE_PX - 2 * inset);
      g.lineWidth = 3;
      g.strokeStyle = 'rgba(255,255,255,.95)';
      g.beginPath();
      g.moveTo(x + inset, y + TILE_PX - inset);
      g.lineTo(x + inset, y + inset);
      g.lineTo(x + TILE_PX - inset, y + inset);
      g.stroke();
      g.strokeStyle = 'rgba(11,20,51,.07)';
      g.beginPath();
      g.moveTo(x + TILE_PX - inset, y + inset);
      g.lineTo(x + TILE_PX - inset, y + TILE_PX - inset);
      g.lineTo(x + inset, y + TILE_PX - inset);
      g.stroke();
      if (rnd() < 0.35) {
        g.strokeStyle = 'rgba(154,152,148,.28)';
        g.lineWidth = 1.5;
        g.beginPath();
        const ax = x + TILE_PX * (0.15 + rnd() * 0.3);
        const ay = y + TILE_PX * (0.15 + rnd() * 0.3);
        const bx = x + TILE_PX * (0.5 + rnd() * 0.35);
        const by = y + TILE_PX * (0.55 + rnd() * 0.35);
        g.moveTo(ax, ay);
        g.quadraticCurveTo((ax + bx) / 2 + (rnd() - 0.5) * 40, (ay + by) / 2, bx, by);
        g.stroke();
      }
    }
  }
  g.strokeStyle = 'rgba(11,20,51,.09)';
  g.lineWidth = 3;
  for (let k = 0; k <= TILES; k++) {
    g.beginPath();
    g.moveTo(k * TILE_PX, 0);
    g.lineTo(k * TILE_PX, size);
    g.moveTo(0, k * TILE_PX);
    g.lineTo(size, k * TILE_PX);
    g.stroke();
  }
  return finish(c);
}

/** Metres covered by one repeat of the quartz texture. */
export const QUARTZ_REPEAT_M = 1.5 * TILES;

/** Soft white sheen across the road: transparent at the edges, 10 % in the middle. */
export function sheenTexture(): THREE.CanvasTexture {
  const { c, g } = canvas(64, 1);
  const grad = g.createLinearGradient(0, 0, 64, 0);
  grad.addColorStop(0, 'rgba(255,255,255,0)');
  grad.addColorStop(0.5, 'rgba(255,255,255,.10)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 1);
  return finish(c, false);
}

const CANVAS_STOPS: Record<'A' | 'B' | 'C', { from: [number, number, number, number]; stops: [number, string][] }> = {
  A: { from: [0, 0, 1, 1], stops: [[0, '#0B1433'], [0.6, '#2F4C8F'], [1, '#FFA51F']] },
  B: { from: [0, 1, 1, 0], stops: [[0, '#1D3570'], [0.6, '#9ED8EE'], [1, '#FFFFFF']] },
  C: { from: [0, 0, 0, 1], stops: [[0, '#070D26'], [0.65, '#3A5A96'], [1, '#9ED8EE']] },
};

/** The three painting canvases of the mockups (cA, cB, cC). */
export function paintingTexture(variant: 'A' | 'B' | 'C'): THREE.CanvasTexture {
  const { c, g } = canvas(256, 180);
  const { from, stops } = CANVAS_STOPS[variant];
  const grad = g.createLinearGradient(from[0] * 256, from[1] * 180, from[2] * 256, from[3] * 180);
  for (const [o, col] of stops) grad.addColorStop(o, col);
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 180);
  return finish(c, false);
}

/** Soft radial glow (white core fading to transparent ice) for sprites. */
export function glowTexture(): THREE.CanvasTexture {
  const { c, g } = canvas(128, 128);
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,255,255,.9)');
  grad.addColorStop(0.4, 'rgba(158,216,238,.45)');
  grad.addColorStop(1, 'rgba(158,216,238,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return finish(c, false);
}

/** White radial pool for the spotlight on the floor, bright at its centre. */
export function poolTexture(): THREE.CanvasTexture {
  const { c, g } = canvas(128, 128);
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.55, 'rgba(255,255,255,.55)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return finish(c, false);
}

/** Horizontal scanlines for "souvenirs du futur". */
export function scanlineTexture(): THREE.CanvasTexture {
  const { c, g } = canvas(4, 8);
  g.fillStyle = 'rgba(255,255,255,.55)';
  g.fillRect(0, 0, 4, 2);
  const tex = finish(c);
  tex.magFilter = THREE.NearestFilter;
  return tex;
}
