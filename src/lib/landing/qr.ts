import { seeded } from '@/lib/random';

const FINDER = 7;

/** Position inside the finder square at a corner, or null outside the three finder corners. */
function finderPos(x: number, y: number, n: number): [number, number] | null {
  const fx = x < FINDER ? x : n - 1 - x;
  const fy = y < FINDER ? y : n - 1 - y;
  const inCorner = fx < FINDER && fy < FINDER;
  const bottomRight = x >= FINDER && y >= FINDER;
  return inCorner && !bottomRight ? [fx, fy] : null;
}

function finderCell(fx: number, fy: number): boolean {
  const ring = fx === 0 || fx === FINDER - 1 || fy === 0 || fy === FINDER - 1;
  const core = fx >= 2 && fx <= 4 && fy >= 2 && fy <= 4;
  return ring || core;
}

/** Dark cells of a placeholder QR code (the Brandak QR design replaces it): finder squares plus a seeded fill. */
export function qrPlaceholderCells(seed: number, n = 25): [number, number][] {
  const rnd = seeded(seed);
  const cells: [number, number][] = [];
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const finder = finderPos(x, y, n);
      const dark = finder ? finderCell(...finder) : rnd() < 0.45;
      if (dark) cells.push([x, y]);
    }
  }
  return cells;
}
