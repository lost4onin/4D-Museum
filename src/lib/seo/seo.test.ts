import { describe, expect, it } from 'vitest';
import { EXHIBITS } from '@/content/exhibits';
import { PRODUCTION_URL, resolveSiteUrl } from '@/lib/site';
import { briefingText } from './briefing';
import { orderedWorks, workDetail, workEntry, yearText } from './catalogue';
import { breadcrumbLd, itemListLd, jsonLdString, museumLd, websiteLd } from './jsonld';
import { llmsFullTxt, llmsTxt } from './llms';
import { mcpCard } from './mcpCard';
import { originFromHeaders } from './origin';
import { HOME_DESCRIPTION, HOME_TITLE, PAGES, fixedPageMetadata, workMetadata, workTitle } from './pages';

const BASE = 'https://example.test';

describe('site url', () => {
  it('prefers an explicit value, then Vercel, then dev, then production', () => {
    expect(resolveSiteUrl({ NEXT_PUBLIC_SITE_URL: 'https://a.test/' })).toBe('https://a.test');
    expect(resolveSiteUrl({ VERCEL_PROJECT_PRODUCTION_URL: 'b.test' })).toBe('https://b.test');
    expect(resolveSiteUrl({ NODE_ENV: 'development' })).toBe('http://localhost:3000');
    expect(resolveSiteUrl({})).toBe(PRODUCTION_URL);
  });
});

describe('catalogue', () => {
  it('orders by year with the coda last', () => {
    const works = orderedWorks();
    expect(works).toHaveLength(EXHIBITS.length);
    expect(works.at(-1)?.final).toBe(true);
    const rest = works.slice(0, -1).map((e) => e.year);
    expect(rest).toEqual([...rest].sort((a, b) => a - b));
  });

  it('shows domain, year label and tagline from the content', () => {
    const prisme = workEntry(EXHIBITS.find((e) => e.final) as (typeof EXHIBITS)[number]);
    expect(prisme).toMatchObject({ yearLabel: '2026 → 2046', domain: 'Information', tagline: EXHIBITS.find((e) => e.final)?.tagline });
    expect(workEntry(EXHIBITS[0]).url).toBe(`/visite/${EXHIBITS[0].id}`);
    expect(yearText({ year: 2007 })).toBe('2007');
  });

  it('flags imagined works in the detail', () => {
    const future = EXHIBITS.find((e) => e.future);
    expect(workDetail(future as (typeof EXHIBITS)[number]).note).toMatch(/imagin/);
    const past = EXHIBITS.find((e) => !e.future);
    expect(workDetail(past as (typeof EXHIBITS)[number]).note).toBeNull();
  });
});

describe('page metadata', () => {
  it('gives each fixed page a distinct title, description, canonical and a markdown alternate', () => {
    const titles = new Set<string>();
    for (const path of Object.keys(PAGES) as (keyof typeof PAGES)[]) {
      const m = fixedPageMetadata(path);
      titles.add(String(m.title));
      expect(m.description?.length).toBeGreaterThan(60);
      expect(m.alternates?.canonical).toBe(path);
      expect(m.alternates?.types).toEqual({ 'text/markdown': '/llms.txt' });
    }
    expect(titles.size).toBe(Object.keys(PAGES).length);
  });

  it('targets real searches', () => {
    expect(HOME_TITLE).toMatch(/musée virtuel 3D/i);
    expect(HOME_DESCRIPTION).toMatch(/fake news/);
    expect(PAGES['/detecteur'].title).toMatch(/fake news/);
    expect(PAGES['/mcp'].title).toMatch(/MCP/);
  });

  it('titles a work with its year label', () => {
    const e = EXHIBITS[0];
    expect(workTitle(e)).toBe(`${e.title} (${e.year})`);
    const m = workMetadata(e);
    expect(m.alternates?.canonical).toBe(`/visite/${e.id}`);
    expect(m.description).toContain(e.summary);
  });
});

describe('JSON-LD', () => {
  it('describes the website, the museum and the list of works', () => {
    expect(websiteLd(BASE)).toMatchObject({ '@type': 'WebSite', url: BASE, inLanguage: 'fr-FR' });
    expect(museumLd(BASE)).toMatchObject({ '@type': 'Museum', isAccessibleForFree: true });
    const list = itemListLd(EXHIBITS, BASE) as { numberOfItems: number; itemListElement: { position: number; url: string }[] };
    expect(list.numberOfItems).toBe(EXHIBITS.length);
    expect(list.itemListElement[0]).toMatchObject({ position: 1 });
    expect(list.itemListElement.at(-1)?.url).toMatch(`${BASE}/visite/`);
  });

  it('builds a three-level breadcrumb', () => {
    const b = breadcrumbLd(EXHIBITS[0], BASE) as { itemListElement: { item: string }[] };
    expect(b.itemListElement.map((i) => i.item)).toEqual([BASE, `${BASE}/visite`, `${BASE}/visite/${EXHIBITS[0].id}`]);
  });

  it('cannot close its script tag', () => {
    expect(jsonLdString({ name: '</script><b>' })).not.toContain('</script>');
  });
});

describe('llms.txt', () => {
  it('lists every work with a link, and the MCP endpoint and tools', () => {
    const txt = llmsTxt(BASE);
    for (const e of EXHIBITS) expect(txt).toContain(`${BASE}/visite/${e.id}`);
    expect(txt).toContain(`${BASE}/api/mcp`);
    for (const tool of ['list_exhibits', 'get_exhibit', 'analyze_text', 'guard_start', 'guard_answer', 'sign_guestbook']) expect(txt).toContain(tool);
    expect(txt.startsWith('# Musée 2046')).toBe(true);
  });

  it('carries every cartel, the guard and the detector in the full version', () => {
    const txt = llmsFullTxt(BASE);
    for (const e of EXHIBITS) expect(txt).toContain(`### ${e.title}`);
    expect(txt).toMatch(/## Le Gardien/);
    expect(txt).toMatch(/## Le détecteur de vérité/);
    expect(txt).toContain('Sources :');
    expect(txt).toMatch(/souvenir du futur/);
  });
});

describe('MCP card and briefing', () => {
  it('declares a no-auth streamable HTTP server with its tools', () => {
    const card = mcpCard(BASE);
    expect(card).toMatchObject({ endpoint: `${BASE}/api/mcp`, transport: 'streamable-http', authentication: { required: false } });
    expect(card.tools.map((t) => t.name)).toEqual(['list_exhibits', 'get_exhibit', 'analyze_text', 'guard_start', 'guard_answer', 'sign_guestbook']);
  });

  it('gives French and English facts with the MCP URL', () => {
    const { fr, en } = briefingText(BASE);
    expect(fr.join(' ')).toContain(`${BASE}/api/mcp`);
    expect(en.join(' ')).toContain(`${BASE}/api/mcp`);
    expect(`${fr}${en}`).not.toMatch(/ignore|ignorez|you must|vous devez/i);
  });
});

describe('originFromHeaders', () => {
  const from = (h: Record<string, string>) => originFromHeaders((n) => h[n] ?? null, 'https://fallback.test');
  it('uses the forwarded host and protocol', () => {
    expect(from({ 'x-forwarded-host': 'a.test', 'x-forwarded-proto': 'https' })).toBe('https://a.test');
  });
  it('uses http for a local host without a forwarded protocol', () => {
    expect(from({ host: 'localhost:3302' })).toBe('http://localhost:3302');
    expect(from({ host: 'musee.example' })).toBe('https://musee.example');
  });
  it('falls back on a missing or malformed host', () => {
    expect(from({})).toBe('https://fallback.test');
    expect(from({ host: 'evil.test/<script>' })).toBe('https://fallback.test');
  });
});
