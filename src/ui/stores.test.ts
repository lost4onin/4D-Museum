import { describe, expect, it } from 'vitest';
import { reducedMotion, scrollStore, viewportStore } from './stores';

const win = (matches: boolean) =>
  ({ matchMedia: (q: string) => ({ matches: matches && q === '(prefers-reduced-motion: reduce)' }) }) as unknown as Window;

describe('reducedMotion', () => {
  it('reads prefers-reduced-motion', () => {
    expect(reducedMotion(win(true))).toBe(true);
    expect(reducedMotion(win(false))).toBe(false);
  });

  it('is false without a window or matchMedia', () => {
    expect(reducedMotion(undefined)).toBe(false);
    expect(reducedMotion({} as Window)).toBe(false);
  });
});

describe('stores', () => {
  it('start at the top of the page on a 1440×900 viewport', () => {
    expect(scrollStore.get().p).toBe(0);
    expect(viewportStore.get().vfov).toBe(60);
  });
});
