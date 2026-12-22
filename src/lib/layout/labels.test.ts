import { describe, expect, it } from 'vitest';
import {
  DESKTOP_LABELS,
  PHONE_LABELS,
  labelOptionsFor,
  layoutLabels,
  safeAreaFor,
  selectLabels,
  type LabelCandidate,
  type PlacedLabel,
} from './labels';

const area = safeAreaFor(1440, 900);
const phone = safeAreaFor(390, 844);

const c = (id: string, x: number, y: number, depth: number, side: -1 | 0 | 1 = 1, w = 220, h = 30): LabelCandidate => ({
  id,
  x,
  y,
  depth,
  side,
  w,
  h,
});

function noOverlap(placed: PlacedLabel[]) {
  for (let i = 0; i < placed.length; i++) {
    for (let j = i + 1; j < placed.length; j++) {
      const a = placed[i];
      const b = placed[j];
      const apart = a.left + a.w <= b.left || b.left + b.w <= a.left || a.top + a.h <= b.top || b.top + b.h <= a.top;
      expect(apart, `${a.id} overlaps ${b.id}`).toBe(true);
    }
  }
}

function allInside(placed: PlacedLabel[], s = area) {
  for (const p of placed) {
    expect(p.left).toBeGreaterThanOrEqual(s.margin - 0.5);
    expect(p.left + p.w).toBeLessThanOrEqual(s.width - s.margin + 0.5);
    expect(p.top).toBeGreaterThanOrEqual(s.top - 0.5);
    expect(p.top + p.h).toBeLessThanOrEqual(s.height - s.bottom + 0.5);
  }
}

describe('options', () => {
  it('give phones two labels and desktops more', () => {
    expect(labelOptionsFor(390, true)).toBe(PHONE_LABELS);
    expect(labelOptionsFor(800, true)).toBe(PHONE_LABELS);
    expect(labelOptionsFor(1440, false)).toBe(DESKTOP_LABELS);
    expect(PHONE_LABELS.maxCount).toBe(2);
  });

  it('keep 16 px from the edges and clear the HUD row', () => {
    expect(area.margin).toBe(16);
    expect(area.top).toBeGreaterThanOrEqual(84);
    expect(phone.top).toBeGreaterThanOrEqual(80);
  });
});

describe('selectLabels', () => {
  it('keeps the nearest per side on phones', () => {
    const picked = selectLabels(
      [c('far-r', 300, 400, 12, 1), c('near-r', 330, 300, 4, 1), c('near-l', 60, 300, 6, -1), c('far-l', 90, 400, 9, -1)],
      phone,
      PHONE_LABELS,
    );
    expect(picked.map((p) => p.id)).toEqual(['near-r', 'near-l']);
  });

  it('drops anchors off screen', () => {
    expect(selectLabels([c('off', -20, 300, 3)], area, DESKTOP_LABELS)).toEqual([]);
    expect(selectLabels([c('below', 300, 1000, 3)], area, DESKTOP_LABELS)).toEqual([]);
  });

  it('caps the total', () => {
    const many = Array.from({ length: 10 }, (_, i) => c(`l${i}`, 100 + i * 120, 400, i, ([-1, 0, 1] as const)[i % 3]));
    expect(selectLabels(many, area, DESKTOP_LABELS)).toHaveLength(6);
  });
});

describe('phone layout', () => {
  it('skips a side whose nearest item is mostly off screen and takes the next one', () => {
    const picked = layoutLabels([c('cut', 372, 400, 4, 1), c('next', 280, 420, 9, 1)], phone, PHONE_LABELS);
    expect(picked.map((p) => p.id)).toEqual(['next']);
  });

  it('drops a label that would have to move away from its item instead of overlapping it', () => {
    expect(layoutLabels([c('high', 200, 110, 3, 1, 200, 48)], phone, PHONE_LABELS)).toEqual([]);
  });

  it('never overlaps its neighbour and keeps 16 px from the edges', () => {
    const placed = layoutLabels([c('l', 110, 420, 4, -1, 190, 48), c('r', 290, 430, 5, 1, 190, 48)], phone, PHONE_LABELS);
    noOverlap(placed);
    allInside(placed, phone);
  });
});

describe('layoutLabels', () => {
  it('puts a label above its anchor with a stem', () => {
    const [p] = layoutLabels([c('a', 700, 400, 5)], area, DESKTOP_LABELS);
    expect(p.left).toBe(590);
    expect(p.top).toBe(400 - 14 - 30);
    expect(p.stem).toBe(14);
    expect(p.stemX).toBe(110);
  });

  it('clamps labels at the edges instead of clipping them', () => {
    const placed = layoutLabels([c('left', 70, 400, 4, -1), c('right', 1370, 400, 5, 1)], area, DESKTOP_LABELS);
    expect(placed).toHaveLength(2);
    allInside(placed);
    expect(placed[0].stemX).toBe(54);
  });

  it('drops an anchor within 4 % of a side edge: its item would be cut off', () => {
    expect(layoutLabels([c('edge', 30, 400, 4, -1), c('edge2', 1430, 400, 5, 1)], area, DESKTOP_LABELS)).toHaveLength(0);
  });

  it('keeps labels below the HUD row', () => {
    const [p] = layoutLabels([c('high', 700, 60, 3)], area, DESKTOP_LABELS);
    expect(p.top).toBe(area.top);
    expect(p.stem).toBe(0);
  });

  it('never overlaps: the farther label moves to a free spot', () => {
    const placed = layoutLabels(
      [c('near', 700, 400, 3), c('far', 720, 405, 8), c('farther', 690, 398, 12)],
      area,
      DESKTOP_LABELS,
    );
    expect(placed[0].id).toBe('near');
    expect(placed).toHaveLength(3);
    noOverlap(placed);
    allInside(placed);
  });

  it('drops a label that cannot fit', () => {
    const tiny = { width: 300, height: 260, top: 80, bottom: 120, margin: 16 };
    const placed = layoutLabels([c('a', 150, 130, 3, 1, 250, 40), c('b', 150, 130, 4, -1, 250, 40)], tiny, DESKTOP_LABELS);
    expect(placed.map((p) => p.id)).toEqual(['a']);
  });

  it('narrows a label wider than the screen', () => {
    const [p] = layoutLabels([c('wide', 195, 400, 3, 1, 600, 44)], phone, PHONE_LABELS);
    expect(p.w).toBe(390 - 32);
    allInside([p], phone);
  });

  it('holds for a crowded random scene', () => {
    let seed = 7;
    const rnd = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    const crowd = Array.from({ length: 14 }, (_, i) =>
      c(`r${i}`, rnd() * 1440, 100 + rnd() * 600, rnd() * 20, ([-1, 0, 1] as const)[i % 3], 120 + rnd() * 200, 28 + rnd() * 20),
    );
    const placed = layoutLabels(crowd, area, DESKTOP_LABELS);
    expect(placed.length).toBeGreaterThan(0);
    noOverlap(placed);
    allInside(placed);
  });
});
