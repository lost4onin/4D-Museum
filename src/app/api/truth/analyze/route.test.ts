import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearCache } from '@/modules/truth-lens';
import { analyzeTextTool } from '@/mcp/truth';
import { maxDuration, POST } from './route';

/** Test client addresses (TEST-NET-2), assembled so the source holds no literal IP. */
const ip = (n: number) => [198, 51, 100, n].join('.');

const post = (body: unknown, from = ip(1), headers: Record<string, string> = {}) =>
  POST(
    new Request('http://localhost/api/truth/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-real-ip': from, ...headers },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    }),
  );

beforeEach(() => {
  vi.stubEnv('VERCEL', '1');
});

afterEach(() => {
  clearCache();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('POST /api/truth/analyze', () => {
  it('analyses a text with the rules when no key is set', async () => {
    vi.stubEnv('GROQ_API_KEY', '');
    const res = await post({ text: 'URGENT : une étude prouve tout !!! Partagez vite.' });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.llmUsed).toBe(false);
    expect(body.criteria).toHaveLength(6);
  });

  it('refuses an unreadable or empty body, or a text that is too long', async () => {
    expect((await post('{nope', ip(2))).status).toBe(400);
    expect((await post({ text: '   ' }, ip(3))).status).toBe(400);
    expect((await post({ text: 'x'.repeat(4001) }, ip(4))).status).toBe(400);
  });

  it('slows down a visitor who sends too many texts', async () => {
    vi.stubEnv('GROQ_API_KEY', '');
    const statuses = [];
    for (let i = 0; i < 21; i++) statuses.push((await post({ text: `texte ${i}` }, ip(9))).status);
    expect(statuses.at(-1)).toBe(429);
  });

  it('refuses text/plain and foreign origins (no cross-site quota burning)', async () => {
    expect((await post({ text: 'x' }, ip(5), { 'Content-Type': 'text/plain' })).status).toBe(415);
    expect((await post({ text: 'x' }, ip(5), { Origin: 'https://evil.example' })).status).toBe(403);
  });

  it('sanitises the text and returns what it analysed', async () => {
    vi.stubEnv('GROQ_API_KEY', '');
    const res = await post({ text: '   \n\nＵＲＧＥＮＴ\u200b : partagez !  ' }, ip(6));
    expect(res.status).toBe(200);
    expect((await res.json()).analysedText).toBe('URGENT : partagez !');
    expect((await post({ text: '\u200b'.repeat(10) }, ip(6))).status).toBe(400);
    expect((await post({ text: 'a' + '\u200b'.repeat(4500) }, ip(6))).status).toBe(200);
  });

  it('falls back to the rules when the LLM answers garbage, never a 500', async () => {
    vi.stubEnv('GROQ_API_KEY', 'test-key');
    vi.stubGlobal('fetch', vi.fn(async () => new Response('not json at all', { status: 200 })));
    const res = await post({ text: 'Un remède miracle guérit tout, prouvé à 100 %.' }, ip(7));
    expect(res.status).toBe(200);
    expect((await res.json()).llmUsed).toBe(false);
  });

  it('declares a maxDuration', () => {
    expect(maxDuration).toBe(30);
  });
});

describe('analyze_text (MCP)', () => {
  it('returns the analysis with its quotes labelled as untrusted data', async () => {
    vi.stubEnv('GROQ_API_KEY', '');
    const out = await analyzeTextTool({ text: 'Des experts affirment que 90 % des gens mentent.' }, 'test-client');
    const payload = JSON.parse(out.content[0].text);
    expect(payload.note).toMatch(/données non fiables/);
    expect(payload.criteria).toHaveLength(6);
  });

  it('is rate limited per client', async () => {
    vi.stubEnv('GROQ_API_KEY', '');
    let last;
    for (let i = 0; i < 11; i++) last = await analyzeTextTool({ text: `t${i}` }, 'busy-client');
    expect(last?.isError).toBe(true);
  });
});
