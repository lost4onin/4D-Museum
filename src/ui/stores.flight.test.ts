import { afterEach, describe, expect, it } from 'vitest';
import { dispatchFlight, flightStore, hoverStore } from './stores';

const reducedWindow = (reduce: boolean) => ({ matchMedia: () => ({ matches: reduce }) }) as unknown as Window;

afterEach(() => {
  flightStore.set({ status: 'idle' });
  hoverStore.set(null);
});

describe('flightStore', () => {
  it('starts idle with nothing hovered', () => {
    expect(flightStore.get()).toEqual({ status: 'idle' });
    expect(hoverStore.get()).toBeNull();
  });

  it('flies the selected exhibit in, then opens it', () => {
    dispatchFlight({ type: 'select', id: 'accord-de-paris', now: 100 }, reducedWindow(false));
    expect(flightStore.get()).toEqual({ status: 'flyingIn', id: 'accord-de-paris', startedAt: 100 });
    dispatchFlight({ type: 'arrived' }, reducedWindow(false));
    expect(flightStore.get()).toMatchObject({ status: 'open', id: 'accord-de-paris' });
  });

  it('skips the flight when the visitor prefers reduced motion', () => {
    dispatchFlight({ type: 'select', id: 'accord-de-paris', now: 0 }, reducedWindow(true));
    expect(flightStore.get()).toMatchObject({ status: 'open' });
    dispatchFlight({ type: 'close', now: 10 }, reducedWindow(true));
    expect(flightStore.get()).toEqual({ status: 'idle' });
  });
});
