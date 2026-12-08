// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { json, jsonError, MESSAGES, tooMany } from './http';

describe('http helpers', () => {
  it('answers errors as { error, code } with the right status and no caching', async () => {
    const r = jsonError('internal');
    expect(r.status).toBe(500);
    expect(r.headers.get('cache-control')).toBe('no-store');
    expect(await r.json()).toEqual({ error: MESSAGES.internal, code: 'internal' });
    expect((await jsonError('invalid', 'Autre.').json()).error).toBe('Autre.');
  });

  it('sets Retry-After on 429', async () => {
    const r = tooMany(2.2, 'Doucement.');
    expect(r.status).toBe(429);
    expect(r.headers.get('retry-after')).toBe('3');
    expect(tooMany(0).headers.get('retry-after')).toBe('1');
  });

  it('serialises data without caching', async () => {
    const r = json({ a: 1 }, { status: 201, headers: { 'x-a': 'b' } });
    expect(r.status).toBe(201);
    expect(r.headers.get('x-a')).toBe('b');
    expect(r.headers.get('cache-control')).toBe('no-store');
    expect(json(1).status).toBe(200);
  });
});
