import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createMemoryRepository, type Repository, setRepositoryForTests } from '@/server/db';
import { issuePassToken, PASS_PURPOSE } from '@/server/guestbook/tokens';
import { sign } from '@/server/security';
import { signGuestbookTool } from './guestbook';

let repo: Repository;
let n = 0;
const request = () => new Request('http://localhost/api/mcp', { headers: { 'x-forwarded-for': `10.7.${Math.floor(++n / 250)}.${n % 250}` } });
const pass = (gameId = `g${++n}`, kind: 'human' | 'machine' | 'unknown' = 'machine') => issuePassToken({ gameId, kind, confidence: 90 });
const out = (r: { structuredContent?: Record<string, unknown> }) => r.structuredContent as { status: string; confirmationToken?: string; verdict: string; message: string };

beforeEach(() => {
  process.env.TRUST_PROXY_HEADERS = '1';
  repo = createMemoryRepository();
  setRepositoryForTests(repo);
});
afterEach(() => setRepositoryForTests());

describe('sign_guestbook', () => {
  it('previews first, writes nothing, then writes as pending with the guard’s verdict', async () => {
    const req = request();
    const first = await signGuestbookTool({ guestbookToken: pass('game-a'), name: 'Assistant', message: 'Belle visite, merci.' }, req);
    expect(first.isError).toBeUndefined();
    expect(out(first)).toMatchObject({ status: 'preview', verdict: 'Machine suspectée' });
    expect(await repo.listGuestbook({ status: 'all', limit: 5 })).toEqual([]);

    const second = await signGuestbookTool({ confirmationToken: out(first).confirmationToken }, req);
    expect(out(second)).toMatchObject({ status: 'pending', message: 'Belle visite, merci.' });
    const [entry] = await repo.listGuestbook({ status: 'all', limit: 5 });
    expect(entry).toMatchObject({ name: 'Assistant', origin: 'mcp', verdict: 'machine', status: 'pending' });
    expect(await repo.listGuestbook({ status: 'approved', limit: 5 })).toEqual([]);
  });

  it('signs once per game', async () => {
    const token = pass('game-b', 'human');
    const req = request();
    const preview = await signGuestbookTool({ guestbookToken: token, name: 'Ada', message: 'Bonjour le musée' }, req);
    await signGuestbookTool({ confirmationToken: out(preview).confirmationToken }, req);
    const again = await signGuestbookTool({ guestbookToken: token, name: 'Ada', message: 'Encore moi' }, req);
    expect(again.isError).toBe(true);
    const replay = await signGuestbookTool({ confirmationToken: out(preview).confirmationToken }, req);
    expect(replay.isError).toBe(true);
    expect(await repo.listGuestbook({ status: 'all', limit: 5 })).toHaveLength(1);
  });

  it('writes once when two confirmations race, and hands the pass back if the write fails', async () => {
    const req = request();
    const preview = await signGuestbookTool({ guestbookToken: pass('game-race', 'human'), name: 'Ada', message: 'Course de confirmations' }, req);
    const token = out(preview).confirmationToken;
    const both = await Promise.all([signGuestbookTool({ confirmationToken: token }, req), signGuestbookTool({ confirmationToken: token }, req)]);
    expect(both.filter((r) => r.isError)).toHaveLength(1);
    expect(await repo.listGuestbook({ status: 'all', limit: 5 })).toHaveLength(1);

    const retry = await signGuestbookTool({ guestbookToken: pass('game-fail', 'human'), name: 'Ada', message: 'Écriture qui échoue' }, req);
    const add = repo.addGuestbookEntry.bind(repo);
    repo.addGuestbookEntry = () => Promise.reject(new Error('down'));
    expect((await signGuestbookTool({ confirmationToken: out(retry).confirmationToken }, req)).isError).toBe(true);
    repo.addGuestbookEntry = add;
    expect((await signGuestbookTool({ confirmationToken: out(retry).confirmationToken }, req)).isError).toBeUndefined();
  });

  it('limits previews per game', async () => {
    const t = pass('game-previews', 'human');
    const req = request();
    const results = [];
    for (let i = 0; i < 6; i++) results.push((await signGuestbookTool({ guestbookToken: t, name: 'Ada', message: `Aperçu numéro ${i}` }, req)).isError);
    expect(results.slice(0, 5).every((e) => e === undefined)).toBe(true);
    expect(results[5]).toBe(true);
  });

  it('needs a genuine pass: none, forged, or minted for another purpose', async () => {
    for (const guestbookToken of [undefined, 'x'.repeat(30), sign('guard-game', { g: 'x', k: 'human', c: 5 })]) {
      const r = await signGuestbookTool({ guestbookToken, name: 'Ada', message: 'Bonjour' }, request());
      expect(r.isError).toBe(true);
      expect(r.content[0].text).toMatch(/guard_start/);
    }
  });

  it('refuses links and markup at the preview, and an edited confirmation token', async () => {
    const t = pass();
    expect((await signGuestbookTool({ guestbookToken: t, name: 'Bot', message: 'Visitez https://exemple.fr' }, request())).isError).toBe(true);
    expect((await signGuestbookTool({ guestbookToken: t, name: 'Bot', message: '<b>hop</b>' }, request())).isError).toBe(true);
    expect((await signGuestbookTool({ guestbookToken: t, name: '', message: 'Bonjour' }, request())).isError).toBe(true);
    const forged = await signGuestbookTool({ confirmationToken: `${'a'.repeat(20)}.${'b'.repeat(20)}` }, request());
    expect(forged.isError).toBe(true);
    expect(PASS_PURPOSE).toBe('guestbook-pass');
  });

  it('limits signatures per client per day', async () => {
    const req = request();
    for (let i = 0; i < 3; i++) {
      const p = await signGuestbookTool({ guestbookToken: pass(), name: 'Bot', message: `Message numéro ${i}` }, req);
      expect((await signGuestbookTool({ confirmationToken: out(p).confirmationToken }, req)).isError).toBeUndefined();
    }
    const p = await signGuestbookTool({ guestbookToken: pass(), name: 'Bot', message: 'Un de trop' }, req);
    const refused = await signGuestbookTool({ confirmationToken: out(p).confirmationToken }, req);
    expect(refused.isError).toBe(true);
    expect(refused.content[0].text).toMatch(/Trop de signatures/);
  });
});
