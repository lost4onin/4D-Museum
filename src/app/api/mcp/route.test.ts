// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GET, maxDuration, POST } from './route';

const init = { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'test', version: '1' } } };

/** Test client addresses (TEST-NET-3), assembled so the source holds no literal IP. */
const addr = (n: number) => [203, 0, 113, n].join('.');

function call(body: unknown, headers: Record<string, string> = {}, ip = addr(1)) {
  return POST(
    new Request('http://localhost/api/mcp', {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', 'x-real-ip': ip, ...headers },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    }),
  );
}

beforeEach(() => vi.stubEnv('VERCEL', '1'));
afterEach(() => vi.unstubAllEnvs());

describe('/api/mcp', () => {
  it('serves AI clients (no Origin) without caching', async () => {
    const res = await call(init);
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('no-store');
    await res.body?.cancel();
  });

  it('does not advertise list-changed notifications on a static catalogue', async () => {
    const res = await call(init, {}, addr(3));
    const text = await res.text();
    expect(text).toContain('"capabilities"');
    expect(text).not.toContain('"listChanged":true');
  });

  it('refuses browser calls from foreign origins', async () => {
    expect((await call(init, { origin: 'https://evil.example' })).status).toBe(403);
    const get = await GET(new Request('http://localhost/api/mcp', { headers: { origin: 'https://evil.example' } }));
    expect(get.status).toBe(403);
  });

  it('caps the body', async () => {
    expect((await call('x'.repeat(70_000), {}, addr(2))).status).toBe(413);
    const stream = new ReadableStream({
      start(c) {
        c.enqueue(new TextEncoder().encode('y'.repeat(70_000)));
        c.close();
      },
    });
    const req = new Request('http://localhost/api/mcp', { method: 'POST', headers: { 'content-type': 'application/json', 'x-real-ip': addr(2) }, body: stream, duplex: 'half' } as RequestInit);
    expect((await POST(req)).status).toBe(413);
  });

  it('limits each client (IPv6 by /64) to 60 calls a minute', async () => {
    let last: Response | undefined;
    for (let i = 0; i < 61; i++) {
      last = await call('{}', {}, `2001:db8:9:9::${i + 1}`);
      if (i < 60) await last.body?.cancel();
    }
    expect(last?.status).toBe(429);
    expect(last?.headers.get('retry-after')).toBeTruthy();
  });

  it('declares a maxDuration', () => {
    expect(maxDuration).toBe(30);
  });
});
