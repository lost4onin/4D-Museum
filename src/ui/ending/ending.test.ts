import { describe, expect, it, vi } from 'vitest';
import { formatDuration, shareText, shareVisit, shouldShowEnding } from './ending';

describe('ending', () => {
  it('shows only when armed, idle and arrived', () => {
    expect(shouldShowEnding(0.99, true, false)).toBe(true);
    expect(shouldShowEnding(0.9, true, false)).toBe(false);
    expect(shouldShowEnding(0.99, false, false)).toBe(false);
    expect(shouldShowEnding(0.99, true, true)).toBe(false);
  });

  it('formats durations', () => {
    expect(formatDuration(38_000)).toBe('38\u00A0s');
    expect(formatDuration(252_000)).toBe('4\u00A0min\u00A012\u00A0s');
    expect(formatDuration(3_900_000)).toBe('1\u00A0h\u00A005\u00A0min');
  });

  it('shares with the Web Share API, else copies', async () => {
    const text = shareText(3, 16);
    const share = vi.fn().mockResolvedValue(undefined);
    expect(await shareVisit(text, { nav: { share, clipboard: { writeText: vi.fn() } } as never, url: 'u' })).toBe('shared');
    const writeText = vi.fn().mockResolvedValue(undefined);
    expect(await shareVisit(text, { nav: { clipboard: { writeText } } as never, url: 'u' })).toBe('copied');
    expect(writeText).toHaveBeenCalled();
    expect(await shareVisit(text, { url: 'u' })).toBe('failed');
  });
});

describe('walkedAfter', () => {
  it('counts small forward steps only', async () => {
    const { walkedAfter, WALK_STEP_MAX } = await import('./ending');
    expect(walkedAfter(0.1, 0.2, 0.2 + WALK_STEP_MAX / 2)).toBeCloseTo(0.1 + WALK_STEP_MAX / 2);
    expect(walkedAfter(0.1, 0, 1)).toBeCloseTo(0.1);
    expect(walkedAfter(0.1, 0.5, 0.4)).toBeCloseTo(0.1);
  });
});
