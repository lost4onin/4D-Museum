import { describe, expect, it } from 'vitest';
import { underLabel } from './soapstone';

describe('underLabel', () => {
  const label = { left: 100, top: 100, right: 300, bottom: 140 };
  it('is true when the glyph overlaps a plaque label', () => {
    expect(underLabel({ x: 200, y: 120 }, [label])).toBe(true);
    expect(underLabel({ x: 200, y: 150 }, [label])).toBe(true);
  });
  it('is false when it is clear of every label', () => {
    expect(underLabel({ x: 500, y: 120 }, [label])).toBe(false);
    expect(underLabel({ x: 200, y: 400 }, [label])).toBe(false);
    expect(underLabel({ x: 200, y: 120 }, [])).toBe(false);
  });
});
