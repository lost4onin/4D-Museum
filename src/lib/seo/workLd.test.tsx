import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { EXHIBITS } from '@/content/exhibits';
import { fixedPageMetadata, SHARE_IMAGE, workMetadata } from './pages';
import { workLd } from './jsonld';
import { WorkJsonLd } from './WorkJsonLd';

const BASE = 'https://example.test';
const past = EXHIBITS.find((e) => !e.future && e.sources?.length)!;
const future = EXHIBITS.find((e) => e.future)!;

describe('workLd', () => {
  it('describes a real work with its date and its sources as citations', () => {
    const ld = workLd(past, BASE) as Record<string, unknown>;
    expect(ld['@type']).toBe('CreativeWork');
    expect(ld.url).toBe(`${BASE}/visite/${past.id}`);
    expect(ld.datePublished).toBe(String(past.year));
    expect(ld.citation).toEqual(past.sources);
  });

  it('flags an imagined work as fiction and gives it no publication date', () => {
    const ld = workLd(future, BASE) as Record<string, unknown>;
    expect(ld.genre).toMatch(/fiction/);
    expect(ld.datePublished).toBeUndefined();
    expect(String(ld.description)).toMatch(/imaginée/);
  });

  it('renders as one escaped ld+json script', () => {
    const { container } = render(<WorkJsonLd exhibit={past} />);
    const script = container.querySelector('script[type="application/ld+json"]');
    expect(JSON.parse(script!.innerHTML)['@type']).toBe('CreativeWork');
  });
});

describe('share image', () => {
  it('is set on the fixed pages and on the works', () => {
    for (const meta of [fixedPageMetadata('/mcp'), fixedPageMetadata('/confidentialite'), workMetadata(past)]) {
      expect(meta.openGraph?.images).toEqual([SHARE_IMAGE]);
      expect(meta.twitter?.images).toEqual([SHARE_IMAGE.url]);
    }
  });
});
