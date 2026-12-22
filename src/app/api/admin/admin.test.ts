// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryRepository, type Repository, setRepositoryForTests } from '@/server/db';
import { sessionValid, sessionValue } from '@/server/telemetry/admin';
import { GET as exportRows } from './export/route';
import { POST as purge } from './purge/route';
import { POST as session } from './session/route';

const TOKEN = 'admin-secret';
let repo: Repository;

beforeEach(() => {
  repo = createMemoryRepository();
  setRepositoryForTests(repo);
  vi.stubEnv('ADMIN_TOKEN', TOKEN);
});
afterEach(() => {
  setRepositoryForTests();
  vi.unstubAllEnvs();
});

const form = (fields: Record<string, string>, origin = 'https://musee.test') =>
  new Request('https://musee.test/api/admin/session', {
    method: 'POST',
    headers: { origin, 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(fields).toString(),
  });

describe('admin routes without ADMIN_TOKEN', () => {
  it('answer 404', async () => {
    vi.stubEnv('ADMIN_TOKEN', '');
    expect((await exportRows(new Request('https://musee.test/api/admin/export?table=events'))).status).toBe(404);
    expect((await purge(new Request('https://musee.test/api/admin/purge', { method: 'POST' }))).status).toBe(404);
    expect((await session(form({ token: 'x' }))).status).toBe(404);
  });
});

describe('session', () => {
  it('sets a session cookie for the right token, never the token itself', async () => {
    const response = await session(form({ token: TOKEN }));
    expect(response.status).toBe(303);
    expect(response.headers.get('location')).toBe('https://musee.test/admin');
    const cookie = response.headers.get('set-cookie') ?? '';
    expect(cookie).toMatch(/musee_admin=[0-9a-z]+\.[\w-]+;/);
    expect(cookie).toContain('Max-Age=28800');
    const value = /musee_admin=([^;]+)/.exec(cookie)?.[1] ?? '';
    expect(sessionValid(value, TOKEN)).toBe(true);
    expect(cookie).toContain('HttpOnly');
    expect(cookie).not.toContain(TOKEN);
    expect(response.headers.get('x-robots-tag')).toContain('noindex');
  });

  it('refuses a wrong token, other sites, and too many tries', async () => {
    expect((await session(form({ token: 'nope' }))).headers.get('location')).toContain('erreur=1');
    expect((await session(form({ token: TOKEN }, 'https://evil.test'))).status).toBe(403);
    const bad = new Request('https://musee.test/api/admin/session', { method: 'POST', body: 'x', headers: { 'content-type': 'multipart/form-data' } });
    expect((await session(bad)).headers.get('location')).toContain('erreur=1');
    let last: Response | null = null;
    for (let i = 0; i < 11; i++) last = await session(form({ token: 'nope' }));
    expect(last?.headers.get('location')).toContain('erreur=trop');
  });

  it('rate-limits token guesses on the API routes, before checking the token', async () => {
    const guess = (token: string) => exportRows(new Request('https://musee.test/api/admin/export?table=events', { headers: { 'x-admin-token': token } }));
    let last = 0;
    for (let i = 0; i < 20; i++) last = (await guess('nope')).status;
    expect(last).toBe(401);
    expect((await guess('nope')).status).toBe(429);
    // locked out: even the right token waits
    expect((await guess(TOKEN)).status).toBe(429);
    // a cookie session is not a guess
    const cookie = `musee_admin=${sessionValue(TOKEN)}`;
    expect((await exportRows(new Request('https://musee.test/api/admin/export?table=events', { headers: { cookie } }))).status).toBe(200);
  });

  it('logs out', async () => {
    const response = await session(form({ action: 'logout' }));
    expect(response.headers.get('set-cookie')).toContain('Max-Age=0');
  });
});

describe('export', () => {
  const get = (query: string, headers: Record<string, string> = { authorization: `Bearer ${TOKEN}` }) =>
    exportRows(new Request(`https://musee.test/api/admin/export?${query}`, { headers }));

  it('needs the token', async () => {
    expect((await get('table=events', {})).status).toBe(401);
  });

  it('exports JSON and CSV', async () => {
    await repo.recordMcpCall({ tool: '=cmd', argsSummary: null, clientName: 'c', ok: true, at: 1 });
    const json = await get('table=mcp_calls&limit=abc');
    expect(json.headers.get('content-type')).toContain('application/json');
    expect((await json.json())[0]).toMatchObject({ tool: '=cmd' });
    const csv = await get('table=mcp_calls&format=csv&limit=5');
    expect(csv.headers.get('content-disposition')).toMatch(/attachment; filename="musee-2046-mcp_calls-.*\.csv"/);
    expect(await csv.text()).toContain(`"'=cmd"`);
  });

  it('rejects unknown tables and reports a down database', async () => {
    expect((await get('table=users')).status).toBe(400);
    vi.spyOn(repo, 'exportRows').mockRejectedValue(new Error('down'));
    expect((await get('table=events')).status).toBe(503);
  });
});

describe('purge', () => {
  const req = (headers: Record<string, string>) =>
    new Request('https://musee.test/api/admin/purge', { method: 'POST', headers: { origin: 'https://musee.test', ...headers } });

  it('runs the retention rules for an admin', async () => {
    expect((await purge(req({}))).status).toBe(401);
    const json = await purge(req({ 'x-admin-token': TOKEN }));
    expect(await json.json()).toEqual({ texts: 0, ipHashes: 0, rows: 0 });
    const fromForm = await purge(req({ cookie: `musee_admin=${sessionValue(TOKEN)}`, 'content-type': 'application/x-www-form-urlencoded' }));
    expect(fromForm.status).toBe(303);
    expect(fromForm.headers.get('location')).toBe('https://musee.test/admin?purge=0-0-0');
    expect((await purge(req({ 'x-admin-token': TOKEN, origin: 'https://evil.test' }))).status).toBe(403);
  });
});
