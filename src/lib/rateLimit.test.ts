import { describe, expect, it } from 'vitest';
import { createRateLimiter } from './rateLimit';

describe('createRateLimiter', () => {
  it('allows `limit` requests per window and per key', () => {
    const limiter = createRateLimiter({ limit: 2, windowMs: 1000 });
    expect(limiter.hit('a', 0)).toBe(true);
    expect(limiter.hit('a', 10)).toBe(true);
    expect(limiter.hit('a', 20)).toBe(false);
    expect(limiter.hit('b', 20)).toBe(true);
  });

  it('opens a new window once the old one is over', () => {
    const limiter = createRateLimiter({ limit: 1, windowMs: 1000 });
    expect(limiter.hit('a', 0)).toBe(true);
    expect(limiter.hit('a', 999)).toBe(false);
    expect(limiter.hit('a', 1000)).toBe(true);
  });

  it('forgets the oldest keys when it grows too big, without resetting everyone', () => {
    const limiter = createRateLimiter({ limit: 1, windowMs: 1000 });
    for (let i = 0; i <= 5001; i++) limiter.hit(`k${i}`, 0);
    expect(limiter.hit('k0', 1)).toBe(true);
    expect(limiter.hit('k5001', 1)).toBe(false);
  });

  it('drops expired windows first', () => {
    const limiter = createRateLimiter({ limit: 1, windowMs: 1000 });
    limiter.hit('busy', 1500);
    for (let i = 0; i < 4999; i++) limiter.hit(`k${i}`, 0);
    limiter.hit('new', 1500);
    expect(limiter.hit('busy', 1600)).toBe(false);
  });
});
