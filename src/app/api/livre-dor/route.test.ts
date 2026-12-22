// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryRepository, type Repository, setRepositoryForTests } from '@/server/db';
import { issuePassToken } from '@/server/guestbook/tokens';
import { POST as moderate } from '../admin/livre-dor/route';
import { POST } from './route';

const VISITOR = '33333333-3333-4333-8333-333333333333';
const OTHER = '44444444-4444-4444-8444-444444444444';
let repo: Repository;
let ip = 0;
const good = { name: 'Ada', message: 'Merci pour cette visite.', verdict: 'human' };

function post(body: unknown, headers: Record<string, string> = {}, fresh = true) {
  if (fresh) ip += 1;
  return POST(
    new Request('http://localhost/api/livre-dor', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-forwarded-for': `10.20.${Math.floor(ip / 250)}.${ip % 250}`, ...headers },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    }),
  );
}

beforeEach(() => {
  vi.stubEnv('TRUST_PROXY_HEADERS', '1');
  repo = createMemoryRepository();
  setRepositoryForTests(repo);
});
afterEach(() => {
  setRepositoryForTests();
  vi.unstubAllEnvs();
});

describe('POST /api/livre-dor', () => {
  it('stamps the verdict from a signed pass token, and « none » without a valid one', async () => {
    const passToken = issuePassToken({ gameId: 'g1', kind: 'human', confidence: 80 });
    expect((await post({ ...good, verdict: 'machine', passToken })).status).toBe(201);
    expect((await post({ ...good, passToken: passToken + 'x' })).status).toBe(201);
    const rows = await repo.listGuestbook({ status: 'all', limit: 5 });
    expect(rows.map((r) => r.verdict).sort()).toEqual(['human', 'none']);
  });

  it('stores a signature as pending, stamped « none » without a pass token, and nothing is public yet', async () => {
    const res = await post(good);
    expect(res.status).toBe(201);
    expect(await res.json()).toMatchObject({ ok: true, status: 'pending' });
    expect(await repo.listGuestbook({ status: 'approved', limit: 5 })).toEqual([]);
    expect(await repo.listGuestbook({ status: 'all', limit: 5 })).toMatchObject([{ name: 'Ada', origin: 'human', verdict: 'none', status: 'pending' }]);
  });

  it('refuses links, markup, empty fields, a bad verdict, bad JSON and other sites', async () => {
    expect((await post({ ...good, message: 'Voir https://exemple.fr' })).status).toBe(400);
    expect((await post({ ...good, name: '<b>x</b>' })).status).toBe(400);
    expect((await post({ ...good, message: ' ' })).status).toBe(400);
    expect((await post({ ...good, verdict: 'dieu' })).status).toBe(400);
    expect((await post('{nope')).status).toBe(400);
    expect((await post(good, { origin: 'https://evil.test' })).status).toBe(403);
    expect(await repo.listGuestbook({ status: 'all', limit: 5 })).toEqual([]);
  });

  it('still signs for a visitor who opted out of telemetry', async () => {
    expect((await post(good, { 'x-visitor': OTHER, 'x-musee-optout': '1', 'sec-gpc': '1' })).status).toBe(201);
  });

  it('limits a visitor to three signatures a day, even from new addresses', async () => {
    const statuses = [];
    for (let i = 0; i < 4; i++) statuses.push((await post(good, { 'x-visitor': VISITOR })).status);
    expect(statuses).toEqual([201, 201, 201, 429]);
  });

  it('limits one address too', async () => {
    const statuses = [];
    for (let i = 0; i < 7; i++) statuses.push((await post(good, {}, i === 0)).status);
    expect(statuses.at(-1)).toBe(429);
  });
});

describe('POST /api/admin/livre-dor', () => {
  const form = (fields: Record<string, string>, headers: Record<string, string> = { authorization: 'Bearer secret-token' }) =>
    moderate(
      new Request('http://localhost/api/admin/livre-dor', {
        method: 'POST',
        headers: { origin: 'http://localhost', 'content-type': 'application/x-www-form-urlencoded', ...headers },
        body: new URLSearchParams(fields).toString(),
      }),
    );

  it('is a 404 without ADMIN_TOKEN and a 401 without the token', async () => {
    expect((await form({ id: 'x', status: 'approved' })).status).toBe(404);
    vi.stubEnv('ADMIN_TOKEN', 'secret-token');
    expect((await form({ id: 'x', status: 'approved' }, {})).status).toBe(401);
  });

  it('approves, rejects, and refuses unknown statuses or ids', async () => {
    vi.stubEnv('ADMIN_TOKEN', 'secret-token');
    const entry = await repo.addGuestbookEntry({ name: 'Ada', message: 'Bonjour', verdict: 'human', origin: 'human' });
    const ok = await form({ id: entry.id, status: 'approved' });
    expect(ok.status).toBe(303);
    expect(ok.headers.get('location')).toContain('/admin?livre=approved');
    expect(await repo.listGuestbook({ status: 'approved', limit: 5 })).toHaveLength(1);
    await form({ id: entry.id, status: 'rejected' });
    expect(await repo.listGuestbook({ status: 'approved', limit: 5 })).toHaveLength(0);
    expect((await form({ id: entry.id, status: 'deleted' })).status).toBe(400);
    expect((await form({ id: 'absent', status: 'approved' })).headers.get('location')).toContain('livre=absent');
  });

  it('refuses other sites', async () => {
    vi.stubEnv('ADMIN_TOKEN', 'secret-token');
    expect((await form({ id: 'x', status: 'approved' }, { authorization: 'Bearer secret-token', origin: 'https://evil.test' })).status).toBe(403);
  });
});
