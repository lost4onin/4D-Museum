import { describe, expect, it } from 'vitest';
import { nextCoach, SCROLL_HINT_DISMISS_P } from './CoachMarks';

const base = { shown: null, wanted: null, up: false, dialogOpen: false, p: 0.12, startP: 0 } as const;

describe('nextCoach', () => {
  it('shows the wanted hint', () => {
    expect(nextCoach({ ...base, wanted: 'scroll' })).toBe('scroll');
  });
  it('keeps the scroll hint until the visitor scrolls, however long it takes', () => {
    const shown = { ...base, shown: 'scroll', startP: 0.12 } as const;
    expect(nextCoach({ ...shown, p: 0.12 })).toBe('scroll');
    expect(nextCoach({ ...shown, p: 0.12 + SCROLL_HINT_DISMISS_P / 2 })).toBe('scroll');
    expect(nextCoach({ ...shown, p: 0.12 + SCROLL_HINT_DISMISS_P + 0.001 })).toBeNull();
  });
  it('does not drop the scroll hint on the render that shows it', () => {
    expect(nextCoach({ ...base, wanted: 'scroll', p: 0.5, startP: 0 })).toBe('scroll');
  });
  it('drops the click hint when the column is gone, and any hint under a dialog', () => {
    expect(nextCoach({ ...base, shown: 'click', up: true })).toBe('click');
    expect(nextCoach({ ...base, shown: 'click', up: false })).toBeNull();
    expect(nextCoach({ ...base, shown: 'scroll', dialogOpen: true })).toBeNull();
  });
});
