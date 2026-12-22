import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEMOS } from '@/content/truthDemos';
import { recordDetectorRun } from '@/server/telemetry';
import { clearCache } from '@/modules/truth-lens';
import { analyzeTextTool } from '@/mcp/truth';
import { maxDuration, POST } from './route';

vi.mock('@/server/telemetry', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/server/telemetry')>()),
  recordDetectorRun: vi.fn(),
}));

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
  vi.mocked(recordDetectorRun).mockClear();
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

  it('records every analysis with the visitor\u2019s privacy choice, and never the quoted evidence', async () => {
    vi.stubEnv('GROQ_API_KEY', '');
    const visitor = '0b9f1c9e-4c1a-4d0e-9a51-2f3c4d5e6f70';
    await post({ text: 'URGENT : une étude prouve tout !!!' }, ip(10), { 'x-visitor': visitor, 'x-musee-optout': '1' });
    expect(recordDetectorRun).toHaveBeenCalledOnce();
    const [privacy, row] = vi.mocked(recordDetectorRun).mock.calls[0];
    expect(privacy).toMatchObject({ visitorId: visitor, optedOut: true });
    expect(row).toMatchObject({ source: 'web', llmUsed: false, model: null });
    expect(JSON.stringify(row.summary)).not.toMatch(/étude prouve/);
  });

  it('runs an example through the real engine, keeps its LLM result, and tags it', async () => {
    vi.stubEnv('GROQ_API_KEY', 'test-key');
    const demo = DEMOS[0];
    const judgement = {
      claims: [{ quote: 'progressé d’environ 30 %', kind: 'chiffre', verdict: 'plausible', confidence: 0.7, base: 'texte', reason: 'Ordre de grandeur cohérent.' }],
      criteria: Object.fromEntries(['sources', 'ton', 'absolus', 'chiffres', 'dates', 'coherence'].map((id) => [id, { score: 80, explanation: 'Correct.', quotes: [] }])),
      uncertainties: [],
      tips: [],
      injection: false,
    };
    const groq = vi.fn(async () => Response.json({ choices: [{ message: { content: JSON.stringify(judgement) } }], model: 'openai/gpt-oss-120b' }));
    vi.stubGlobal('fetch', groq);
    const first = await (await post({ text: demo.text, example: demo.id }, ip(11))).json();
    const again = await (await post({ text: demo.text, example: demo.id }, ip(11))).json();
    expect(first.llmUsed).toBe(true);
    expect(again).toEqual(first);
    expect(groq).toHaveBeenCalledOnce();
    expect(vi.mocked(recordDetectorRun).mock.calls[0][1].summary).toMatchObject({ example: demo.id });
  });

  it('declares a maxDuration', () => {
    expect(maxDuration).toBe(30);
  });
});

/** A text carrying Unicode tag characters (invisible "ASCII smuggling"), built from code points. */
const smuggled = (visible: string) => visible + String.fromCodePoint(0xe0069, 0xe0067, 0xe006e) + '\u200b';

describe('hidden characters, on both channels', () => {
  const visible = 'Des experts affirment que 90 % des gens mentent.';

  it('the site strips them, flags an injection and caps the score', async () => {
    vi.stubEnv('GROQ_API_KEY', '');
    const body = await (await post({ text: smuggled(visible) }, ip(30))).json();
    expect(body.analysedText).toBe(visible);
    expect(body.injection).toBe(true);
    expect(body.score).toBeLessThanOrEqual(55);
    expect(body.uncertainties[0]).toMatch(/invisibles/);
    expect(vi.mocked(recordDetectorRun).mock.calls[0][1].text).toBe(visible);
  });

  it('MCP does the same, and the clean text is not flagged', async () => {
    vi.stubEnv('GROQ_API_KEY', '');
    const flagged = JSON.parse((await analyzeTextTool({ text: smuggled(visible) })).content[0].text);
    expect(flagged).toMatchObject({ analysedText: visible, injection: true });
    expect(flagged.score).toBeLessThanOrEqual(55);
    expect(vi.mocked(recordDetectorRun).mock.calls[0][1].text).toBe(visible);
    const clean = JSON.parse((await analyzeTextTool({ text: visible })).content[0].text);
    expect(clean.injection).toBe(false);
  });

  it('MCP refuses a text that is only invisible characters', async () => {
    const out = await analyzeTextTool({ text: String.fromCodePoint(0xe0069, 0xe0067) + '\u200b' });
    expect(out).toMatchObject({ isError: true });
    expect(recordDetectorRun).not.toHaveBeenCalled();
  });
});

describe('analyze_text (MCP)', () => {
  it('returns the analysis with its quotes labelled as untrusted data', async () => {
    vi.stubEnv('GROQ_API_KEY', '');
    const out = await analyzeTextTool({ text: 'Des experts affirment que 90 % des gens mentent.' });
    const payload = JSON.parse(out.content[0].text);
    expect(payload.note).toMatch(/données non fiables/);
    expect(payload.criteria).toHaveLength(6);
  });

  it('leaves rate limiting to the route (no per-process limiter), and records the run as mcp', async () => {
    vi.stubEnv('GROQ_API_KEY', '');
    let last;
    for (let i = 0; i < 12; i++) last = await analyzeTextTool({ text: `texte ${i}` });
    expect(last).not.toHaveProperty('isError');
    expect(recordDetectorRun).toHaveBeenCalledTimes(12);
    expect(vi.mocked(recordDetectorRun).mock.calls[0][1]).toMatchObject({ source: 'mcp' });
  });
});
