import { afterEach, describe, expect, it, vi } from 'vitest';
import { clearCache } from '@/modules/truth-lens';
import { analyzeTextTool } from '@/mcp/truth';
import { POST } from './route';

const post = (body: unknown, ip = 'visitor-a') =>
  POST(
    new Request('http://localhost/api/truth/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-forwarded-for': ip },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    }),
  );

afterEach(() => {
  clearCache();
  vi.unstubAllEnvs();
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
    expect((await post('{nope', 'visitor-b')).status).toBe(400);
    expect((await post({ text: '   ' }, 'visitor-c')).status).toBe(400);
    expect((await post({ text: 'x'.repeat(4001) }, 'visitor-d')).status).toBe(400);
  });

  it('slows down a visitor who sends too many texts', async () => {
    vi.stubEnv('GROQ_API_KEY', '');
    const statuses = [];
    for (let i = 0; i < 21; i++) statuses.push((await post({ text: `texte ${i}` }, 'visitor-busy')).status);
    expect(statuses.at(-1)).toBe(429);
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
