// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryRepository, type Repository, setRepositoryForTests } from '@/server/db';

const queued = vi.hoisted(() => [] as (() => unknown)[]);
vi.mock('next/server', () => ({ after: (task: () => unknown) => queued.push(task) }));

import { POST as forget } from './forget/route';
import { POST } from './route';
import { isSameOrigin, readCappedBody } from './schema';

const V = '11111111-1111-4111-8111-111111111111';
let repo: Repository;

const flush = () => Promise.all(queued.splice(0).map((task) => task()));

function post(body: unknown, headers: Record<string, string> = {}, path = '/api/events') {
  return new Request(`https://musee.test${path}`, {
    method: 'POST',
    headers: { 'content-type': 'text/plain;charset=UTF-8', origin: 'https://musee.test', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

const batch = (events: unknown[] = [{ type: 'museum.entered', at: 1 }]) => ({ visitorId: V, locale: 'fr-FR', mobile: false, events });

beforeEach(() => {
  repo = createMemoryRepository();
  setRepositoryForTests(repo);
  queued.length = 0;
});
afterEach(() => setRepositoryForTests());

describe('POST /api/events', () => {
  it('stores a valid batch after the response', async () => {
    const response = await POST(
      post(batch([{ type: 'exhibit.opened', at: 2, path: '/visite', data: { id: '2015-odd-climat', future: false } }])),
    );
    expect(response.status).toBe(204);
    await flush();
    const summary = await repo.summary();
    expect(summary.counts).toMatchObject({ visitors: 1, events: 1 });
  });

  it('stores nothing with GPC or the opt-out header', async () => {
    expect((await POST(post(batch(), { 'sec-gpc': '1' }))).status).toBe(204);
    expect((await POST(post(batch(), { 'x-musee-optout': '1' }))).status).toBe(204);
    await flush();
    expect((await repo.summary()).counts.events).toBe(0);
  });

  it('refuses other sites, oversized, unreadable and invalid bodies', async () => {
    expect((await POST(post(batch(), { origin: 'https://evil.test' }))).status).toBe(403);
    expect((await POST(post('x'.repeat(20_000)))).status).toBe(413);
    expect((await POST(post('{not json'))).status).toBe(400);
    expect((await POST(post({ visitorId: 'nope', events: [] }))).status).toBe(400);
    expect((await POST(post(batch([{ type: 'Bad Type', at: 1 }])))).status).toBe(400);
    expect((await POST(post(batch([{ type: 'a.b', at: 1, path: 'javascript:x' }])))).status).toBe(400);
    const tooMany = Object.fromEntries(Array.from({ length: 9 }, (_, i) => [`k${i}`, i]));
    expect((await POST(post(batch([{ type: 'a.b', at: 1, data: tooMany }])))).status).toBe(400);
  });

  it('refuses a cross-site fetch even without an Origin header', async () => {
    expect((await POST(post(batch(), { origin: '', 'sec-fetch-site': 'cross-site' }))).status).toBe(403);
    expect((await POST(post(batch(), { origin: 'null' }))).status).toBe(403);
    expect((await forget(post({ visitorId: V }, { origin: '', 'sec-fetch-site': 'cross-site' }))).status).toBe(403);
  });

  it('rate-limits by network first: fresh visitor ids do not escape the IP bucket', async () => {
    vi.stubEnv('VERCEL', '1');
    const from = { 'x-real-ip': '198.51.100.7' };
    const id = (n: number) => `11111111-1111-4111-8111-${String(n).padStart(12, '0')}`;
    let last = 0;
    for (let i = 0; i < 31; i++) last = (await POST(post({ ...batch(), visitorId: id(i) }, from))).status;
    expect(last).toBe(429);
    // another network is not affected
    expect((await POST(post({ ...batch(), visitorId: id(99) }, { 'x-real-ip': '198.51.100.8' }))).status).toBe(204);
    vi.unstubAllEnvs();
  });

  it('with no known IP, fresh visitor ids share one ceiling instead of each getting a quota', async () => {
    const id = (n: number) => `22222222-2222-4222-8222-${String(n).padStart(12, '0')}`;
    let last = 0;
    for (let i = 0; i < 301; i++) last = (await POST(post({ ...batch(), visitorId: id(i) }))).status;
    expect(last).toBe(429);
  });

  it('rate-limits a burst', async () => {
    let last = 0;
    for (let i = 0; i < 31; i++) last = (await POST(post(batch()))).status;
    expect(last).toBe(429);
  });
});

describe('POST /api/events/forget', () => {
  it('erases one visitor’s rows', async () => {
    await repo.recordVisit({ visitorId: V, optedOut: false });
    const response = await forget(post({ visitorId: V }, {}, '/api/events/forget'));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ deleted: 1 });
  });

  it('validates and limits', async () => {
    expect((await forget(post({ visitorId: V }, { origin: 'https://evil.test' }))).status).toBe(403);
    expect((await forget(post('x'.repeat(2000)))).status).toBe(413);
    expect((await forget(post('{'))).status).toBe(400);
    expect((await forget(post({ visitorId: 'x' }))).status).toBe(400);
    let last = 0;
    for (let i = 0; i < 6; i++) last = (await forget(post({ visitorId: V }))).status;
    expect(last).toBe(429);
  });

  it('says so when the database is down', async () => {
    vi.spyOn(repo, 'forgetVisitor').mockRejectedValue(new Error('down'));
    expect((await forget(post({ visitorId: V }))).status).toBe(503);
  });
});

describe('schema helpers', () => {
  it('checks the origin and caps the body', async () => {
    expect(isSameOrigin(new Request('https://a.test/x'))).toBe(true);
    expect(isSameOrigin(new Request('https://a.test/x', { headers: { origin: 'not a url' } }))).toBe(false);
    const big = new Request('https://a.test/x', { method: 'POST', headers: { 'content-length': '99999' }, body: 'x' });
    expect(await readCappedBody(big)).toBeNull();
    const broken = { headers: new Headers(), text: () => Promise.reject(new Error('x')) } as unknown as Request;
    expect(await readCappedBody(broken)).toBeNull();
  });
});
