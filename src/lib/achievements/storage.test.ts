import { describe, expect, it, vi } from 'vitest';
import { EMPTY_STATE } from './reducer';
import { STORAGE_KEY, loadState, parseState, saveState } from './storage';

function memory(initial?: string) {
  const data = new Map<string, string>(initial ? [[STORAGE_KEY, initial]] : []);
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
}

describe('storage', () => {
  it('round-trips the record under a versioned key', () => {
    expect(STORAGE_KEY).toMatch(/\.v1$/);
    const store = memory();
    const state = { v: 1 as const, unlocked: { plan: 5 }, sets: { x: ['a'] }, steps: { y: 1 } };
    saveState(state, store);
    expect(loadState(store)).toEqual(state);
  });
  it('ignores missing, damaged and foreign records', () => {
    expect(parseState(null)).toBe(EMPTY_STATE);
    expect(parseState('{nope')).toBe(EMPTY_STATE);
    expect(parseState('[]')).toBe(EMPTY_STATE);
    expect(parseState(JSON.stringify({ v: 2, unlocked: { a: 1 } }))).toBe(EMPTY_STATE);
  });
  it('drops malformed entries and keeps the good ones', () => {
    const raw = JSON.stringify({
      v: 1,
      unlocked: { a: 1, b: 'x' },
      sets: { s: ['a', 3], t: 'no' },
      steps: { p: 2, q: 'no' },
    });
    expect(parseState(raw)).toEqual({ v: 1, unlocked: { a: 1 }, sets: { s: ['a'] }, steps: { p: 2 } });
    expect(parseState(JSON.stringify({ v: 1 }))).toEqual({ v: 1, unlocked: {}, sets: {}, steps: {} });
  });
  it('survives a storage that throws, or none at all', () => {
    const broken = {
      getItem: () => {
        throw new Error('denied');
      },
      setItem: vi.fn(() => {
        throw new Error('full');
      }),
    };
    expect(loadState(broken)).toBe(EMPTY_STATE);
    expect(() => saveState(EMPTY_STATE, broken)).not.toThrow();
    expect(loadState(undefined)).toBeDefined();
    expect(() => saveState(EMPTY_STATE, undefined)).not.toThrow();
  });
});
