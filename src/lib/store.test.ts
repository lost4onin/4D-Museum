import { describe, expect, it, vi } from 'vitest';
import { createStore } from './store';

describe('createStore', () => {
  it('returns the initial value', () => {
    expect(createStore({ p: 0 }).get()).toEqual({ p: 0 });
  });

  it('notifies subscribers on set', () => {
    const store = createStore(1);
    const fn = vi.fn();
    store.subscribe(fn);
    store.set(2);
    expect(store.get()).toBe(2);
    expect(fn).toHaveBeenCalledOnce();
  });

  it('passes the previous value to an updater', () => {
    const store = createStore(1);
    store.set((prev) => prev + 41);
    expect(store.get()).toBe(42);
  });

  it('stops notifying after unsubscribe', () => {
    const store = createStore('a');
    const fn = vi.fn();
    const off = store.subscribe(fn);
    off();
    store.set('b');
    expect(fn).not.toHaveBeenCalled();
  });

  it('skips notification when the value is unchanged', () => {
    const store = createStore(5);
    const fn = vi.fn();
    store.subscribe(fn);
    store.set(5);
    expect(fn).not.toHaveBeenCalled();
  });
});
