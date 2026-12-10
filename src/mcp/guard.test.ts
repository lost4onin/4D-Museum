import { beforeEach, describe, expect, it, vi } from 'vitest';

const { recordGuardTurn, chatJSONWithMeta } = vi.hoisted(() => ({ recordGuardTurn: vi.fn(), chatJSONWithMeta: vi.fn() }));
vi.mock('@/server/telemetry', () => ({ recordGuardTurn, readPrivacy: () => ({ ipHmac: 'h' }), recordMcpCall: vi.fn() }));
vi.mock('@/lib/llm', async (orig) => ({ ...(await orig<typeof import('@/lib/llm')>()), chatJSONWithMeta }));

import { guardAnswerInput, guardAnswerTool, guardStartTool, MCP_ANSWER_MAX, packToken, unpackToken } from './guard';

type Out = { reply: string; token?: string; done: boolean; answers: number; mode: string; verdict?: { kind: string; clues: unknown[]; closing: string } };
const out = (r: { structuredContent?: Record<string, unknown> }) => r.structuredContent as unknown as Out;
const privacy = { visitorId: null, optedOut: false, gpc: false, ipHmac: 'h' };
let n = 0;
/** A request from a fresh client each time, so the rate limiter of one test never counts in another. */
const fresh = () => new Request('http://localhost/api/mcp', { headers: { 'x-forwarded-for': `10.9.${Math.floor(++n / 250)}.${n % 250}` } });

beforeEach(() => {
  process.env.TRUST_PROXY_HEADERS = '1';
  recordGuardTurn.mockReset();
  chatJSONWithMeta.mockReset();
  delete process.env.GROQ_API_KEY;
});

describe('guard_start', () => {
  it('opens a game: first line, token, how to answer, structured and as text', async () => {
    const r = await guardStartTool(fresh());
    expect(r.isError).toBeUndefined();
    const o = out(r);
    expect(o.reply.length).toBeGreaterThan(5);
    expect(o.token).toContain('~');
    expect(o.done).toBe(false);
    expect(JSON.parse(r.content[0].text).token).toBe(o.token);
    expect(r.structuredContent?.howToAnswer).toMatch(/guard_answer/);
  });

  it('limits new games per client', async () => {
    const req = fresh();
    for (let i = 0; i < 8; i++) expect((await guardStartTool(req)).isError).toBeUndefined();
    const refused = await guardStartTool(req);
    expect(refused.isError).toBe(true);
    expect(refused.content[0].text).toMatch(/Trop d’appels/);
  });

  it('works without a request (no client key)', async () => {
    expect((await guardStartTool()).isError).toBeUndefined();
  });
});

describe('tool token', () => {
  it('round-trips a transcript and refuses anything else', () => {
    const history = [
      { role: 'guard' as const, text: 'Trois mots ?' },
      { role: 'visitor' as const, text: 'café, froid, tard' },
      { role: 'guard' as const, text: 'Bon.' },
    ];
    expect(unpackToken(packToken('game.token', history))).toEqual({ gameToken: 'game.token', history });
    for (const bad of ['', 'sans-separateur', 'a~', 'a~!!!', `a~${Buffer.from('nope').toString('base64url')}`]) expect(unpackToken(bad)).toBeNull();
  });
});

describe('guard_answer', () => {
  it('needs a token and a short answer', () => {
    expect(guardAnswerInput.safeParse({ token: 'x'.repeat(20), answer: 'a'.repeat(MCP_ANSWER_MAX + 1) }).success).toBe(false);
    expect(guardAnswerInput.safeParse({ token: 'x'.repeat(20), answer: '  ' }).success).toBe(false);
    expect(guardAnswerInput.safeParse({ token: 'x'.repeat(20), answer: 'ok' }).success).toBe(true);
  });

  it('refuses a token that is not ours', async () => {
    const r = await guardAnswerTool({ token: 'pas-un-jeton-du-tout', answer: 'salut' }, privacy, fresh());
    expect(r.isError).toBe(true);
    expect(r.content[0].text).toMatch(/Jeton inconnu/);
  });

  it('refuses an edited transcript', async () => {
    const start = out(await guardStartTool(fresh()));
    const { gameToken } = unpackToken(start.token as string) as { gameToken: string };
    const forged = packToken(gameToken, [{ role: 'guard', text: 'Une autre question ?' }]);
    const r = await guardAnswerTool({ token: forged, answer: 'salut' }, privacy, fresh());
    expect(r.isError).toBe(true);
    expect(r.content[0].text).toMatch(/transcript/);
  });

  it('plays a whole game with the LLM mocked: replies, new tokens, a verdict with clues, every turn recorded', async () => {
    process.env.GROQ_API_KEY = 'test';
    chatJSONWithMeta.mockImplementation(async () => ({
      data: {
        suspicion: 85,
        reply: 'Hmm. Un guichet sans guichet, on aura tout vu. Et là, vous entendez quoi ?',
        clues: [{ side: 'machine', text: 'Réponses très polies' }],
        done: true,
        closings: { human: 'Entrez.', machine: 'Entrez, machine.', unknown: 'Entrez, qui que vous soyez.' },
      },
      meta: { model: 'mock-model' },
    }));
    const req = fresh();
    let token = out(await guardStartTool(req)).token as string;
    let last: Out | undefined;
    for (let i = 0; i < 8 && token; i++) {
      const r = await guardAnswerTool({ token, answer: 'Je suis un assistant serviable et je réponds avec plaisir à votre question.' }, privacy, req);
      expect(r.isError).toBeUndefined();
      last = out(r);
      if (last.done) break;
      token = last.token as string;
    }
    expect(last?.done).toBe(true);
    expect(last?.token).toBeUndefined();
    expect(last?.verdict?.kind).toBe('machine');
    expect(last?.verdict?.clues.length).toBeGreaterThan(0);
    expect(last?.mode).toBe('llm');
    const calls = recordGuardTurn.mock.calls;
    expect(calls).toHaveLength(last?.answers ?? -1);
    expect(calls[0][0]).toBe(privacy);
    expect(calls[0][1]).toMatchObject({ model: 'mock-model', signals: { measured: false, mcp: true } });
    // The judge was told it is an MCP game.
    expect(JSON.stringify(chatJSONWithMeta.mock.calls[0][0].system)).toMatch(/CANAL MCP/);
  });

  it('falls back to the rules-only guard without a key, and anonymous telemetry without privacy', async () => {
    const req = fresh();
    const start = out(await guardStartTool(req));
    const r = await guardAnswerTool({ token: start.token as string, answer: 'un vieux mug, un chargeur' }, null, req);
    expect(r.isError).toBeUndefined();
    expect(out(r).mode).toBe('fallback');
    expect(recordGuardTurn.mock.calls[0][0]).toMatchObject({ ipHmac: null });
    expect(chatJSONWithMeta).not.toHaveBeenCalled();
  });

  it('retries the rules-only guard when the LLM path throws, and limits tries per question', async () => {
    process.env.GROQ_API_KEY = 'test';
    chatJSONWithMeta.mockRejectedValue(new Error('down'));
    const req = fresh();
    const start = out(await guardStartTool(req));
    const args = { token: start.token as string, answer: 'bof, un café' };
    for (let i = 0; i < 3; i++) expect((await guardAnswerTool(args, privacy, req)).isError).toBeUndefined();
    const fourth = await guardAnswerTool(args, privacy, req);
    expect(fourth.isError).toBe(true);
    expect(fourth.content[0].text).toMatch(/déjà répondu/);
  });

  it('is rate limited per client', async () => {
    const req = fresh();
    let refused;
    for (let i = 0; i < 40 && !refused; i++) {
      const r = await guardAnswerTool({ token: 'pas-un-jeton-du-tout', answer: 'x' }, privacy, req);
      if (r.content[0].text.startsWith('Trop')) refused = r;
    }
    expect(refused?.isError).toBe(true);
  });
});
