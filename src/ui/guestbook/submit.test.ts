import { describe, expect, it, vi } from 'vitest';
import { submitSignature } from './submit';

const fields = { name: 'Ada', message: 'Bonjour', verdict: 'human' as const };
const reply = (body: unknown, status = 200) => vi.fn(async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;

describe('submitSignature', () => {
  it('posts JSON and returns the thanks', async () => {
    const send = reply({ ok: true, message: 'Merci !' }, 201);
    expect(await submitSignature(fields, send)).toEqual({ ok: true, message: 'Merci !' });
    const [url, init] = vi.mocked(send).mock.calls[0];
    expect(url).toBe('/api/livre-dor');
    expect(JSON.parse(String(init?.body))).toEqual(fields);
  });

  it('passes the server’s reason on', async () => {
    expect(await submitSignature(fields, reply({ error: 'Pas de lien.' }, 400))).toEqual({ ok: false, text: 'Pas de lien.' });
  });

  it('has a sentence for a broken network or an unreadable answer', async () => {
    const down = vi.fn(async () => {
      throw new Error('offline');
    }) as unknown as typeof fetch;
    expect((await submitSignature(fields, down)).ok).toBe(false);
    const html = vi.fn(async () => new Response('<html>', { status: 502 })) as unknown as typeof fetch;
    expect(await submitSignature(fields, html)).toMatchObject({ ok: false, text: expect.stringContaining('pas pu') });
  });
});
