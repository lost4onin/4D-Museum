// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { allowedOrigins, crossOriginRejected, guardRequest, isAllowedOrigin } from './request';

const prod = { NODE_ENV: 'production', VERCEL_PROJECT_PRODUCTION_URL: '4-d-museum.vercel.app' };

function post(body: BodyInit | null, headers: Record<string, string> = {}, url = 'https://4-d-museum.vercel.app/api/guard') {
  return new Request(url, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body });
}

describe('origins', () => {
  it('allows the site itself, its Vercel domains and SITE_URL', () => {
    const r = post('{}', { host: 'preview.example' });
    const set = allowedOrigins(r, { ...prod, VERCEL_URL: 'musee-abc.vercel.app', SITE_URL: 'https://musee.example/x', NEXT_PUBLIC_SITE_URL: 'not a url' });
    expect([...set].sort()).toEqual(
      ['https://4-d-museum.vercel.app', 'https://musee-abc.vercel.app', 'https://musee.example', 'https://preview.example'].sort(),
    );
  });

  it('allows localhost only outside production', () => {
    const r = post('{}');
    expect(isAllowedOrigin('http://localhost:3300', r, {})).toBe(true);
    expect(isAllowedOrigin('http://localhost:3300', r, prod)).toBe(false);
    expect(isAllowedOrigin('https://evil.example', r, {})).toBe(false);
  });

  it('rejects foreign, null and cross-site browser calls; lets header-less clients through', () => {
    expect(crossOriginRejected(post('{}', { origin: 'https://evil.example' }), prod)).toBe(true);
    expect(crossOriginRejected(post('{}', { origin: 'null' }), prod)).toBe(true);
    expect(crossOriginRejected(post('{}', { 'sec-fetch-site': 'cross-site' }), prod)).toBe(true);
    expect(crossOriginRejected(post('{}', { origin: 'https://4-d-museum.vercel.app', 'sec-fetch-site': 'same-origin' }), prod)).toBe(false);
    expect(crossOriginRejected(post('{}'), prod)).toBe(false);
  });

  it('reads the host header with its protocol', () => {
    const local = ['http', '//localhost:3300'].join(':');
    const r = new Request('https://internal/api', { headers: { host: 'localhost:3300' } });
    expect(allowedOrigins(r, {}).has(local)).toBe(true);
    const v = new Request('https://internal/api', { headers: { host: 'a.example', 'x-forwarded-proto': 'https' } });
    expect(allowedOrigins(v, {}).has('https://a.example')).toBe(true);
  });
});

describe('guardRequest', () => {
  const opts = { maxBytes: 100, env: prod };

  it('accepts same-origin JSON and returns the parsed body', async () => {
    const g = await guardRequest(post('{"a":1}', { 'content-type': 'application/json; charset=utf-8', origin: 'https://4-d-museum.vercel.app' }), opts);
    expect(g).toEqual({ ok: true, body: { a: 1 } });
  });

  it('refuses other content types with 415 (no CORS-free "simple requests")', async () => {
    for (const type of ['text/plain', 'application/x-www-form-urlencoded', '']) {
      const g = await guardRequest(post('{}', { 'content-type': type }), opts);
      expect(g.ok).toBe(false);
      if (!g.ok) {
        expect(g.response.status).toBe(415);
        expect(await g.response.json()).toMatchObject({ code: 'unsupported-media-type', error: expect.any(String) });
      }
    }
  });

  it('refuses cross-origin calls with 403', async () => {
    const g = await guardRequest(post('{}', { origin: 'https://evil.example' }), opts);
    expect(!g.ok && g.response.status).toBe(403);
  });

  it('refuses oversize bodies with 413, declared or streamed', async () => {
    const big = JSON.stringify({ t: 'x'.repeat(200) });
    expect(await guardRequest(post(big), opts).then((g) => !g.ok && g.response.status)).toBe(413);
    const stream = new ReadableStream({
      start(c) {
        c.enqueue(new TextEncoder().encode('{"t":"'));
        c.enqueue(new TextEncoder().encode('y'.repeat(200)));
        c.close();
      },
    });
    const r = new Request('https://4-d-museum.vercel.app/api', { method: 'POST', headers: { 'content-type': 'application/json' }, body: stream, duplex: 'half' } as RequestInit);
    expect(await guardRequest(r, opts).then((g) => !g.ok && g.response.status)).toBe(413);
  });

  it('refuses unreadable JSON and empty bodies with 400', async () => {
    expect(await guardRequest(post('{oops'), opts).then((g) => !g.ok && g.response.status)).toBe(400);
    expect(await guardRequest(post(null), opts).then((g) => !g.ok && g.response.status)).toBe(400);
  });

  it('refuses a body whose stream breaks', async () => {
    const stream = new ReadableStream({
      pull(c) {
        c.error(new Error('reset'));
      },
    });
    const r = new Request('https://4-d-museum.vercel.app/api', { method: 'POST', headers: { 'content-type': 'application/json' }, body: stream, duplex: 'half' } as RequestInit);
    expect(await guardRequest(r, opts).then((g) => !g.ok && g.response.status)).toBe(400);
  });
});
