import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { maxDuration, POST } from './route';

const valid = {
  history: [
    { role: 'guard', text: 'Trois mots ?', tactic: 'three-words' },
    { role: 'visitor', text: 'café froid', signals: { ms: 3000, keystrokes: 10, pasted: false, edits: 1, length: 10 } },
  ],
};

let ip = 0;
function post(body: unknown, headers: Record<string, string> = {}) {
  ip += 1;
  return POST(
    new Request('http://localhost/api/guard', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-forwarded-for': `10.0.0.${ip}`, ...headers },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    }),
  );
}

beforeEach(() => {
  vi.stubEnv('VERCEL', '1');
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('POST /api/guard', () => {
  it('plays a turn without the LLM when no key is set', async () => {
    vi.stubEnv('GROQ_API_KEY', '');
    const res = await post(valid);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toMatchObject({ answers: 1, done: false, mode: 'fallback' });
    expect(body.tactic).toBeDefined();
    expect(body.tactic).not.toBe('three-words');
  });

  it('rejects unreadable and invalid requests', async () => {
    expect((await post('{oops')).status).toBe(400);
    expect((await post({ history: [] })).status).toBe(400);
    expect((await post({ history: [valid.history[1], valid.history[0]] })).status).toBe(400);
    const nine = Array.from({ length: 9 }, () => [valid.history[0], valid.history[1]]).flat();
    expect((await post({ history: nine })).status).toBe(400);
  });

  it('limits each client to 40 turns a minute', async () => {
    vi.stubEnv('GROQ_API_KEY', '');
    const headers = { 'content-type': 'application/json', 'x-forwarded-for': '192.168.1.1, 10.0.0.1' };
    const statuses: number[] = [];
    for (let i = 0; i < 41; i++) {
      statuses.push((await POST(new Request('http://localhost/api/guard', { method: 'POST', headers, body: JSON.stringify(valid) }))).status);
    }
    expect(statuses.slice(0, 40).every((s) => s === 200)).toBe(true);
    expect(statuses[40]).toBe(429);
  });

  it('answers 429 with Retry-After and an in-character message', async () => {
    vi.stubEnv('GROQ_API_KEY', '');
    const headers = { 'content-type': 'application/json', 'x-real-ip': '2001:db8:5:5::1' };
    let res: Response | undefined;
    for (let i = 0; i < 41; i++) {
      // Rotating inside the same /64 does not help.
      const h = { ...headers, 'x-real-ip': `2001:db8:5:5::${i + 1}` };
      res = await POST(new Request('http://localhost/api/guard', { method: 'POST', headers: h, body: JSON.stringify(valid) }));
    }
    expect(res?.status).toBe(429);
    expect(Number(res?.headers.get('retry-after'))).toBeGreaterThan(0);
    expect(await res?.json()).toMatchObject({ code: 'rate-limited', error: expect.stringContaining('Gardien') });
  });

  it('refuses non-JSON content types, foreign origins and oversize bodies', async () => {
    expect((await post(valid, { 'Content-Type': 'text/plain' })).status).toBe(415);
    expect((await post(valid, { Origin: 'https://evil.example' })).status).toBe(403);
    expect((await post(valid, { 'Sec-Fetch-Site': 'cross-site' })).status).toBe(403);
    expect((await post(valid, { Origin: 'http://localhost' })).status).toBe(200);
    const huge = { history: [valid.history[0], { ...valid.history[1], text: 'x'.repeat(70_000) }] };
    expect((await post(huge)).status).toBe(413);
  });

  it('sanitises answers before validating them', async () => {
    vi.stubEnv('GROQ_API_KEY', '');
    const invisible = { history: [valid.history[0], { ...valid.history[1], text: '\u200b\u200d\u2066' }] };
    expect((await post(invisible)).status).toBe(400);
    const padded = { history: [valid.history[0], { ...valid.history[1], text: 'caf\u200bé ' + 'x'.repeat(1490) + '\u200b'.repeat(20) }] };
    expect((await post(padded)).status).toBe(200);
  });

  it('falls back to the rules when the LLM fails, never a 500', async () => {
    vi.stubEnv('GROQ_API_KEY', 'test-key');
    vi.stubGlobal('fetch', vi.fn(async () => new Response('<html>oops</html>', { status: 200 })));
    const res = await post(valid);
    expect(res.status).toBe(200);
    expect((await res.json()).mode).toBe('fallback');
  });

  it('declares a maxDuration above the LLM deadline', () => {
    expect(maxDuration).toBe(30);
  });
});
