import { describe, expect, it } from 'vitest';
import { fontShorthand, isPainted, matCanvasScale, parseBoxShadows, wordRanges } from './paint';

describe('wordRanges', () => {
  it('finds each run of non-space characters, so every word is drawn where the page laid it out', () => {
    expect(wordRanges('  Musée des\n Réussites ')).toEqual([
      [2, 7],
      [8, 11],
      [13, 22],
    ]);
  });

  it('finds nothing in blank text', () => {
    expect(wordRanges(' \n\t ')).toEqual([]);
  });
});

describe('parseBoxShadows', () => {
  it('reads the gold button shadows as the browser computes them', () => {
    const computed =
      'rgb(255, 165, 31) 0px 0px 0px 3px inset, rgba(11, 20, 51, 0.55) 0px 0px 0px 4px inset, rgba(3, 6, 20, 0.35) 5px 5px 0px 0px';
    expect(parseBoxShadows(computed)).toEqual([
      { color: 'rgb(255, 165, 31)', x: 0, y: 0, blur: 0, spread: 3, inset: true },
      { color: 'rgba(11, 20, 51, 0.55)', x: 0, y: 0, blur: 0, spread: 4, inset: true },
      { color: 'rgba(3, 6, 20, 0.35)', x: 5, y: 5, blur: 0, spread: 0, inset: false },
    ]);
  });

  it('accepts a colour written after the offsets and missing blur or spread', () => {
    expect(parseBoxShadows('4px -2px #0b1433')).toEqual([{ color: '#0b1433', x: 4, y: -2, blur: 0, spread: 0, inset: false }]);
  });

  it('finds no shadow in none or an empty value', () => {
    expect(parseBoxShadows('none')).toEqual([]);
    expect(parseBoxShadows('')).toEqual([]);
  });
});

describe('isPainted', () => {
  it('skips fully transparent colours', () => {
    expect(isPainted('rgba(0, 0, 0, 0)')).toBe(false);
    expect(isPainted('transparent')).toBe(false);
    expect(isPainted('')).toBe(false);
  });

  it('paints opaque and translucent colours', () => {
    expect(isPainted('rgb(244, 242, 238)')).toBe(true);
    expect(isPainted('rgba(255, 165, 31, 0.45)')).toBe(true);
  });
});

describe('fontShorthand', () => {
  it('builds a canvas font from the computed style', () => {
    expect(fontShorthand({ fontStyle: 'normal', fontWeight: '700', fontSize: '17px', fontFamily: 'Inter, sans-serif' })).toBe(
      'normal 700 17px Inter, sans-serif',
    );
  });
});

describe('matCanvasScale', () => {
  it('draws the mat at twice the page size', () => {
    expect(matCanvasScale(1440, 900)).toBe(2);
    expect(matCanvasScale(390, 844)).toBe(2);
  });

  it('keeps the longest canvas edge within 4096 px', () => {
    expect(matCanvasScale(2560, 1440)).toBeCloseTo(1.6);
  });
});
