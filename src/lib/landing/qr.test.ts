import { describe, expect, it } from 'vitest';
import { qrPlaceholderCells } from './qr';

const has = (cells: [number, number][], x: number, y: number) => cells.some(([cx, cy]) => cx === x && cy === y);

describe('qrPlaceholderCells', () => {
  const cells = qrPlaceholderCells(2026);

  it('draws the three finder squares: a dark ring, a light gap and a dark core', () => {
    for (const [ox, oy] of [
      [0, 0],
      [18, 0],
      [0, 18],
    ]) {
      expect(has(cells, ox, oy)).toBe(true); // ring corner
      expect(has(cells, ox + 6, oy + 3)).toBe(true); // ring side
      expect(has(cells, ox + 1, oy + 1)).toBe(false); // gap
      expect(has(cells, ox + 3, oy + 3)).toBe(true); // core
    }
  });

  it('keeps every cell inside the 25 × 25 grid', () => {
    expect(cells.every(([x, y]) => x >= 0 && x < 25 && y >= 0 && y < 25)).toBe(true);
  });

  it('fills the rest with a pattern that only depends on the seed', () => {
    expect(qrPlaceholderCells(2026)).toEqual(cells);
    expect(qrPlaceholderCells(7)).not.toEqual(cells);
  });
});
