// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { budgetLimits, createCooldown, createDailyBudget, createLimiter } from './limits';
import { createMemoryStore, setCounterStore } from './store';

beforeEach(() => setCounterStore(createMemoryStore()));
afterEach(() => setCounterStore(null));

describe('createLimiter', () => {
  it('allows `limit` requests per window and per key', async () => {
    const l = createLimiter({ name: 't', limit: 2, windowMs: 1000 });
    expect((await l.check('a', 0)).ok).toBe(true);
    expect(await l.check('a', 10)).toMatchObject({ ok: true, remaining: 0 });
    const third = await l.check('a', 20);
    expect(third.ok).toBe(false);
    expect(third.retryAfterS).toBeGreaterThanOrEqual(1);
    expect((await l.check('b', 20)).ok).toBe(true);
  });

  it('slides: the previous window still weighs at the start of the next one', async () => {
    const l = createLimiter({ name: 's', limit: 2, windowMs: 1000 });
    await l.check('a', 900);
    await l.check('a', 950);
    expect((await l.check('a', 1050)).ok).toBe(false); // 2 × 0.95 + 1 > 2
    expect((await l.check('a', 1900)).ok).toBe(false); // 2 × 0.1 + 2 (the refused call counts too) > 2
    expect((await l.check('a', 2950)).ok).toBe(true); // previous window (2 calls) weighs 0.05: 0.1 + 1 ≤ 2

  });

  it('frees up once both windows are past', async () => {
    const l = createLimiter({ name: 'f', limit: 1, windowMs: 1000 });
    await l.check('a', 0);
    expect((await l.check('a', 999)).ok).toBe(false);
    expect((await l.check('a', 2000)).ok).toBe(true);
  });
});

describe('daily budget', () => {
  it('reads limits from the env with safe defaults', () => {
    expect(budgetLimits({})).toEqual({ requests: 1800, tokens: 360_000 });
    expect(budgetLimits({ LLM_DAILY_REQUESTS: '10', LLM_DAILY_TOKENS: 'x' })).toEqual({ requests: 10, tokens: 360_000 });
    expect(budgetLimits({ LLM_DAILY_REQUESTS: '-1' }).requests).toBe(1800);
  });

  it('closes when requests or tokens are spent, and reopens the next UTC day', async () => {
    const b = createDailyBudget(() => ({ requests: 3, tokens: 100 }));
    const day = Date.UTC(2026, 11, 8, 12);
    expect(await b.available(day)).toBe(true);
    await b.spend(2, 50, day);
    expect(await b.usage(day)).toEqual({ requests: 2, tokens: 50, day: '2026-12-08' });
    await b.spend(0, 60, day);
    expect(await b.available(day)).toBe(false);
    expect(await b.available(day + 86_400_000)).toBe(true);
    await b.spend(3, 0, day + 86_400_000);
    expect(await b.available(day + 86_400_000)).toBe(false);
  });
});

describe('cooldown', () => {
  it('pauses until a time, never shortening an existing pause', async () => {
    const c = createCooldown('x');
    expect(await c.until(0)).toBe(0);
    await c.pause(10, 0);
    expect(await c.until(5000)).toBe(10_000);
    await c.pause(2, 1000);
    expect(await c.until(5000)).toBe(10_000);
    expect(await c.until(10_000)).toBe(0);
  });
});
