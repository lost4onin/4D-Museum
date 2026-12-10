import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { EXHIBITS } from '@/content/exhibits';
import { HomeCrawlText } from './HomeCrawlText';

describe('HomeCrawlText', () => {
  it('links every work and carries the Museum and ItemList data', () => {
    const { container } = render(<HomeCrawlText />);
    const hrefs = screen.getAllByRole('link', { hidden: true }).map((a) => a.getAttribute('href'));
    for (const e of EXHIBITS) expect(hrefs).toContain(`/visite/${e.id}`);
    const types = Array.from(container.querySelectorAll('script[type="application/ld+json"]')).map((s) => JSON.parse(s.textContent ?? '{}')['@type']);
    expect(types).toEqual(['Museum', 'ItemList']);
  });
});
