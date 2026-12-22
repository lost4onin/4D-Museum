// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetTally } from '@/server/security/cspReport';
import { POST } from './route';

const addr = (n: number) => [203, 0, 113, n].join('.');
const post = (body: string, type = 'application/csp-report', ip = addr(1)) =>
  POST(new Request('http://localhost/api/csp-report', { method: 'POST', headers: { 'content-type': type, 'x-real-ip': ip }, body }));
const report = JSON.stringify({ 'csp-report': { 'violated-directive': 'script-src-elem', 'blocked-uri': 'https://x.test/?token=abc' } });

beforeEach(() => {
  vi.stubEnv('VERCEL', '1');
  resetTally();
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('POST /api/csp-report', () => {
  it('answers 204 and logs the directive count, never the URL', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect((await post(report)).status).toBe(204);
    expect(warn).toHaveBeenCalledOnce();
    const line = String(warn.mock.calls[0].join(' '));
    expect(line).toContain('script-src-elem');
    expect(line).not.toMatch(/token|x\.test/);
  });

  it('accepts a report-to batch, and drops what it cannot read without failing', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect((await post(JSON.stringify([{ type: 'csp-violation', body: { effectiveDirective: 'img-src' } }]), 'application/reports+json', addr(2))).status).toBe(204);
    expect((await post('{nope', 'application/json', addr(3))).status).toBe(204);
    expect(warn).toHaveBeenCalledOnce();
  });

  it('refuses other content types and big bodies, and limits each client', async () => {
    expect((await post(report, 'text/plain', addr(4))).status).toBe(415);
    expect((await post('x'.repeat(9000), 'application/csp-report', addr(5))).status).toBe(413);
    let last = 0;
    for (let i = 0; i < 32; i++) last = (await post('{}', 'application/csp-report', addr(6))).status;
    expect(last).toBe(429);
  });
});
