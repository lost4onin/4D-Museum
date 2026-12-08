// @vitest-environment node
import { afterEach, describe, expect, it } from 'vitest';
import { counterStore, createMemoryStore, memoryStore, setCounterStore, withStore, type CounterStore } from './store';

afterEach(() => setCounterStore(null));

describe('createMemoryStore', () => {
  it('counts with an expiry', async () => {
    const s = createMemoryStore();
    expect(await s.incr('a', 1, 100, 0)).toBe(1);
    expect(await s.incr('a', 2, 100, 50)).toBe(3);
    expect(await s.get('a', 99)).toBe(3);
    expect(await s.get('a', 100)).toBe(0);
    expect(await s.incr('a', 1, 100, 100)).toBe(1);
    expect(await s.get('missing', 0)).toBe(0);
  });

  it('keeps the highest value with max', async () => {
    const s = createMemoryStore();
    expect(await s.max('p', 10, 100, 0)).toBe(10);
    expect(await s.max('p', 5, 100, 0)).toBe(10);
    expect(await s.max('p', 20, 100, 0)).toBe(20);
    expect(await s.get('p', 150)).toBe(0);
    expect(await s.max('p', 1, 100, 150)).toBe(1);
  });

  it('evicts expired, then oldest keys, never everything at once', async () => {
    const s = createMemoryStore({ maxKeys: 3 });
    await s.incr('old', 5, 10, 0);
    await s.incr('a', 1, 1000, 0);
    await s.incr('b', 1, 1000, 0);
    await s.incr('c', 1, 1000, 20); // 'old' expired: dropped first
    expect(await s.get('a', 20)).toBe(1);
    await s.max('d', 1, 1000, 20); // full: the oldest live key goes
    expect(await s.get('a', 20)).toBe(0);
    expect(await s.get('b', 20)).toBe(1);
    expect(s.size()).toBe(3);
  });
});

describe('pluggable store', () => {
  it('uses the plugged store and falls back to memory when it fails', async () => {
    const calls: string[] = [];
    const broken: CounterStore = {
      incr: async () => {
        calls.push('incr');
        throw new Error('db down');
      },
      get: async () => 0,
      max: async () => 0,
    };
    setCounterStore(broken);
    expect(counterStore()).toBe(broken);
    expect(await withStore((s) => s.incr('k', 1, 1000, 0))).toBe(1);
    expect(calls).toEqual(['incr']);
    setCounterStore(null);
    expect(counterStore()).toBe(memoryStore());
    await expect(withStore(() => Promise.reject(new Error('x')))).rejects.toThrow('x');
  });
});
