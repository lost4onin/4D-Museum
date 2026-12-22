// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryRepository, type Repository, setRepositoryForTests } from '@/server/db';
import { issuePassToken } from '@/server/guestbook/tokens';
import { POST as moderate } from '../admin/livre-dor/route';
import { csrfFor, sessionValue } from '@/server/telemetry/admin';
import { POST } from './route';

const VISITOR = '33333333-3333-4333-8333-333333333333';
const OTHER = '44444444-4444-4444-8444-444444444444';
let repo: Repository;
let ip = 0;
let seq = 0;
const good = { name: 'Ada', message: 'Merci pour cette visite.', verdict: 'human' };

function post(body: unknown, headers: Record<string, string> = {}, fresh = true) {
  if (fresh) ip += 1;
  // Identical messages are refused as duplicates, so each call gets its own unless a test sends its own text.
  if (typeof body === 'object' && body !== null && (body as { message?: string }).message === good.message) {
    body = { ...body, message: `Merci pour cette visite ${++seq}.` };
  }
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
    const passToken = issuePassToken({ gameId: `web-${Date.now()}`, kind: 'human', confidence: 80 });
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

  it('signs a visitor without a pass, as the dialog sends it (passToken and verdict null)', async () => {
    const res = await post({ ...good, passToken: null, verdict: null });
    expect(res.status).toBe(201);
    expect(await repo.listGuestbook({ status: 'all', limit: 5 })).toMatchObject([{ verdict: 'none', status: 'pending' }]);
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

  it('lets one finished game sign once, then says so', async () => {
    const passToken = issuePassToken({ gameId: `once-${Date.now()}`, kind: 'machine', confidence: 70 });
    expect((await post({ ...good, passToken })).status).toBe(201);
    const second = await post({ ...good, passToken });
    expect(second.status).toBe(400);
    expect((await second.json()).error).toContain('une signature par partie');
  });

  it('gives the pass back when the text is refused, and refuses the same message twice', async () => {
    const passToken = issuePassToken({ gameId: `back-${Date.now()}`, kind: 'human', confidence: 70 });
    expect((await post({ ...good, message: 'Voir evil[.]com', passToken })).status).toBe(400);
    const text = `Un texte unique ${Date.now()}`;
    expect((await post({ ...good, message: text, passToken })).status).toBe(201);
    const again = await post({ ...good, message: text.toUpperCase() + '  !' });
    expect(again.status).toBe(400);
    expect((await again.json()).error).toContain('déjà été envoyé');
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

  it('with a session cookie, needs the page’s anti-forgery token (a header token does not)', async () => {
    vi.stubEnv('ADMIN_TOKEN', 'secret-token');
    const entry = await repo.addGuestbookEntry({ name: 'Ada', message: 'Bonjour', verdict: 'human', origin: 'human' });
    const cookie = sessionValue('secret-token');
    const headers = { cookie: `musee_admin=${cookie}` };
    expect((await form({ id: entry.id, status: 'approved' }, headers)).status).toBe(403);
    expect((await form({ id: entry.id, status: 'approved', csrf: csrfFor('secret-token', 'autre') }, headers)).status).toBe(403);
    expect(await repo.listGuestbook({ status: 'approved', limit: 5 })).toHaveLength(0);
    expect((await form({ id: entry.id, status: 'approved', csrf: csrfFor('secret-token', cookie) }, headers)).status).toBe(303);
    expect(await repo.listGuestbook({ status: 'approved', limit: 5 })).toHaveLength(1);
  });
});
