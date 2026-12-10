// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { EXHIBITS } from '@/content/exhibits';
import { GET as card } from './.well-known/mcp.json/route';
import { GET as list } from './api/oeuvres/route';
import { GET as one, generateStaticParams } from './api/oeuvres/[id]/route';
import { GET as llms } from './llms.txt/route';
import { GET as llmsFull } from './llms-full.txt/route';
import robots, { CRAWLERS } from './robots';
import sitemap from './sitemap';
import OgImage, { contentType, size } from './visite/[id]/opengraph-image';

describe('sitemap', () => {
  it('lists the pages and every work, and not the admin', () => {
    const urls = sitemap().map((e) => e.url);
    expect(urls.filter((u) => u.includes('/visite/'))).toHaveLength(EXHIBITS.length);
    for (const path of ['/visite', '/gardien', '/detecteur', '/mcp']) expect(urls.some((u) => u.endsWith(path))).toBe(true);
    expect(urls.some((u) => u.includes('/admin'))).toBe(false);
    expect(new Set(urls).size).toBe(urls.length);
  });
});

describe('robots', () => {
  it('allows the search and AI crawlers and keeps the admin out', () => {
    const r = robots();
    const rules = r.rules as { userAgent: string; allow: string; disallow: string[] }[];
    for (const bot of CRAWLERS) expect(rules.find((x) => x.userAgent === bot)?.allow).toBe('/');
    expect(CRAWLERS).toEqual(expect.arrayContaining(['GPTBot', 'ClaudeBot', 'PerplexityBot', 'Google-Extended', 'OAI-SearchBot', 'Claude-SearchBot']));
    expect(rules.every((x) => x.disallow.includes('/admin') && x.disallow.includes('/api/admin'))).toBe(true);
    expect(r.sitemap).toMatch(/\/sitemap\.xml$/);
  });
});

describe('llms files and MCP card', () => {
  it('serves /llms.txt and /llms-full.txt as plain text', async () => {
    for (const handler of [llms, llmsFull]) {
      const res = handler();
      expect(res.headers.get('content-type')).toMatch(/^text\/plain/);
      expect((await res.text()).length).toBeGreaterThan(500);
    }
  });

  it('serves the server card as JSON', async () => {
    const res = card();
    const body = await res.json();
    expect(body).toMatchObject({ transport: 'streamable-http', authentication: { required: false } });
    expect(body.endpoint).toMatch(/\/api\/mcp$/);
  });
});

describe('/api/oeuvres', () => {
  it('lists the works', async () => {
    const body = await list().json();
    expect(body.count).toBe(EXHIBITS.length);
    expect(body.oeuvres[0]).toHaveProperty('yearLabel');
  });

  it('returns one cartel, or a 404', async () => {
    const id = EXHIBITS[0].id;
    const ok = await one(new Request('https://x'), { params: Promise.resolve({ id }) });
    expect((await ok.json()).id).toBe(id);
    const missing = await one(new Request('https://x'), { params: Promise.resolve({ id: 'nope' }) });
    expect(missing.status).toBe(404);
    expect(generateStaticParams()).toHaveLength(EXHIBITS.length);
  });
});

describe('opengraph-image', () => {
  it('draws a 1200x630 png for a work and for an unknown id', async () => {
    expect(size).toEqual({ width: 1200, height: 630 });
    expect(contentType).toBe('image/png');
    for (const id of [EXHIBITS[0].id, 'inconnue']) {
      const res = await OgImage({ params: Promise.resolve({ id }) });
      expect(res.headers.get('content-type')).toBe('image/png');
      expect((await res.arrayBuffer()).byteLength).toBeGreaterThan(1000);
    }
  }, 60_000);
});
