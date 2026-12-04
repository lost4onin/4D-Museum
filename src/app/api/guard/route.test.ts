import { afterEach, describe, expect, it, vi } from 'vitest';
import { POST } from './route';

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

afterEach(() => {
  vi.unstubAllEnvs();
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
    const headers = { 'x-forwarded-for': '192.168.1.1, 10.0.0.1' };
    const statuses: number[] = [];
    for (let i = 0; i < 41; i++) {
      statuses.push((await POST(new Request('http://localhost/api/guard', { method: 'POST', headers, body: JSON.stringify(valid) }))).status);
    }
    expect(statuses.slice(0, 40).every((s) => s === 200)).toBe(true);
    expect(statuses[40]).toBe(429);
  });
});
