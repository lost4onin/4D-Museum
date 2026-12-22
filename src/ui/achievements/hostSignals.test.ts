import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AchievementEvent } from '@/lib/achievements/types';
import { END_FROM, IDLE_MS, JUMP_P, KEY_ACTIONS_NEEDED, startHostSignals, WALKED_P, WORKS_PASSED } from './hostSignals';

const scene = { scroll: { dropEnd: 0.12 }, drop: { fadeFrom: 0.1 } };

function setup(onHome = true) {
  let p = 0;
  const walkers = new Set<(year: number) => void>();
  const listeners = new Set<() => void>();
  const events: AchievementEvent[] = [];
  const stop = startHostSignals({
    feed: (e) => events.push(e),
    progress: () => p,
    subscribeScroll: (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    scene,
    onHome: () => onHome,
    subscribeWalked: (l) => {
      walkers.add(l);
      return () => walkers.delete(l);
    },
  });
  const scrollTo = (next: number) => {
    p = next;
    listeners.forEach((l) => l());
  };
  /** Scrolls in steps of 0.1, the way a visitor walks. */
  const walkTo = (next: number) => {
    while (Math.abs(next - p) > 1e-9) scrollTo(Math.abs(next - p) < 0.1 ? next : p + Math.sign(next - p) * 0.1);
  };
  const pass = (year: number) => walkers.forEach((l) => l(year));
  return { events, stop, scrollTo, walkTo, pass, types: () => events.map((e) => e.type) };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('startHostSignals', () => {
  it('reports crossing the entrance, the end, and the way back, once each', () => {
    const s = setup();
    s.scrollTo(0.05);
    expect(s.types()).toEqual([]);
    s.walkTo(END_FROM);
    s.walkTo(0.5);
    s.walkTo(0.13);
    s.walkTo(0.13);
    expect(s.types()).toEqual(['entrance.crossed', 'scroll.end', 'scroll.start']);
    s.stop();
  });

  it('does not hand out the end to a jump to the last item', () => {
    const s = setup();
    s.scrollTo(1);
    expect(JUMP_P).toBeLessThan(1);
    expect(s.types()).toEqual(['entrance.crossed']);
    s.stop();
  });

  it('gives the end to a jump once enough works have been passed', () => {
    const s = setup();
    s.scrollTo(1);
    for (let year = 2010; year < 2010 + WORKS_PASSED - 1; year += 1) s.pass(year);
    expect(s.types()).not.toContain('scroll.end');
    s.pass(2030);
    expect(s.types()).toContain('scroll.end');
    s.stop();
  });

  it('needs a real stretch of walking', () => {
    const s = setup();
    s.walkTo(WALKED_P / 2);
    s.scrollTo(1);
    expect(s.types()).not.toContain('scroll.end');
    s.stop();
  });

  it('does not report a way back before the end was reached', () => {
    const s = setup();
    s.walkTo(0.3);
    s.walkTo(0.13);
    expect(s.types()).toEqual(['entrance.crossed']);
    s.stop();
  });

  it('reports idling at the entrance after a minute, unless something moves', () => {
    const s = setup();
    vi.advanceTimersByTime(IDLE_MS - 1000);
    document.dispatchEvent(new Event('pointermove'));
    vi.advanceTimersByTime(IDLE_MS - 1000);
    expect(s.types()).toEqual([]);
    vi.advanceTimersByTime(1500);
    expect(s.types()).toEqual(['entrance.idled']);
    s.stop();
  });

  it('does not count idling off the home page or inside the museum', () => {
    const away = setup(false);
    vi.advanceTimersByTime(IDLE_MS * 2);
    expect(away.types()).toEqual([]);
    away.stop();
    const inside = setup();
    inside.scrollTo(0.5);
    vi.advanceTimersByTime(IDLE_MS * 2);
    expect(inside.types()).toEqual(['entrance.crossed']);
    inside.stop();
  });

  it('detects keyboard-only use, but not once the pointer was used', () => {
    const keys = setup();
    for (let i = 0; i < KEY_ACTIONS_NEEDED; i++) document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab' }));
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'a' }));
    expect(keys.types()).toEqual(['keyboard.used']);
    keys.stop();
    const mouse = setup();
    document.dispatchEvent(new Event('pointerdown'));
    for (let i = 0; i < KEY_ACTIONS_NEEDED; i++) document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    expect(mouse.types()).toEqual([]);
    mouse.stop();
  });

  it('stops listening on cleanup', () => {
    const s = setup();
    s.stop();
    vi.advanceTimersByTime(IDLE_MS * 2);
    s.scrollTo(0.5);
    expect(s.types()).toEqual([]);
  });
});
