import { describe, expect, it } from 'vitest';
import { MUSEUM_MILESTONES } from '@/models';
import { type Cartel, CARTELS, cartelOf, sourceLabel } from './cartels';

const entries: [string, Cartel][] = Object.entries(CARTELS);

describe('CARTELS', () => {
  it('has one complete cartel per milestone, and no other', () => {
    expect(Object.keys(CARTELS).sort()).toEqual(MUSEUM_MILESTONES.map((m) => m.id).sort());
    for (const [, c] of entries) {
      for (const field of ['title', 'summary', 'story', 'where', 'who', 'whyItMatters', 'domain'] as const) {
        expect(c[field].trim().length).toBeGreaterThan(0);
      }
      expect(c.sources.length).toBeGreaterThanOrEqual(1);
      expect(c.sources.length).toBeLessThanOrEqual(4);
      for (const url of c.sources) expect(url).toMatch(/^https:\/\//);
    }
  });

  it('keeps titles short enough for a plaque, in French sentence case', () => {
    for (const [, c] of entries) {
      expect(c.title.length).toBeLessThanOrEqual(48);
      expect(c.title).not.toMatch(/&/);
      expect(c.title).not.toMatch(/ : [A-ZÉ]/);
    }
  });

  it('writes a teaser distinct from a 3–5 sentence story, and a short « why it matters »', () => {
    const sentences = (t: string) => t.split(/(?<=[.!?])\s+(?=[A-ZÀ-ÖØ-Þ«])/).length;
    for (const [, c] of entries) {
      expect(c.summary).not.toBe(c.story);
      expect(sentences(c.story)).toBeGreaterThanOrEqual(3);
      expect(sentences(c.story)).toBeLessThanOrEqual(5);
      expect(sentences(c.whyItMatters)).toBeLessThanOrEqual(2);
    }
  });

  it('uses French typography: curly apostrophes and no-break spaces before double punctuation', () => {
    for (const [, c] of entries) {
      const text = [c.title, c.summary, c.story, c.where, c.who, c.whyItMatters, c.tagline ?? '', c.coda ?? ''].join(' ');
      expect(text).not.toMatch(/'/);
      expect(text).not.toMatch(/ [:;!?»]/);
      expect(text).not.toMatch(/« /);
    }
  });

  it('keeps the facts straight: no « particule de Dieu », Paris and the SDGs told apart', () => {
    const all = JSON.stringify(CARTELS);
    expect(all).not.toMatch(/particule de Dieu/i);
    expect(CARTELS['2015-odd-climat'].story).toMatch(/12 décembre 2015/);
    expect(CARTELS['2015-odd-climat'].story).toMatch(/193 États membres de l’ONU/);
  });

  it('names the finale once, as the team’s coda', () => {
    const prisme = CARTELS['2026-prisme-ia'];
    expect(prisme.title).toBe('Prisme, le détecteur de vérité');
    expect(prisme.tagline).toBe('Info ou intox\u00a0?');
    expect(prisme.coda).toBe('Inventé en 2026, toujours debout en 2046');
    expect(prisme.yearLabel).toBe('2026 → 2046');
    expect(prisme.who).toMatch(/lablabi lab/);
    expect(JSON.stringify(CARTELS)).not.toMatch(/Prisme-26|Investigateur/);
  });

  it('frames every work after 2026 as a souvenir du futur grounded in real research', () => {
    for (const m of MUSEUM_MILESTONES.filter((x) => x.year > 2026)) {
      expect(CARTELS[m.id as keyof typeof CARTELS].story).toMatch(/souvenir du futur/i);
    }
  });
});

describe('cartelOf', () => {
  it('finds a cartel by id and ignores unknown or inherited keys', () => {
    expect(cartelOf('2019-trou-noir')?.domain).toBe('Espace');
    expect(cartelOf('inconnue')).toBeUndefined();
    expect(cartelOf('toString')).toBeUndefined();
  });
});

describe('sourceLabel', () => {
  it('names known institutions, sub-domains included', () => {
    expect(sourceLabel('https://www.nobelprize.org/prizes/chemistry/2020/summary/')).toBe('Prix Nobel');
    expect(sourceLabel('https://science.nasa.gov/mission/webb/')).toBe('NASA');
    expect(sourceLabel('https://sdgs.un.org/goals')).toBe('Nations unies');
    expect(sourceLabel('https://lmf.llnl.gov/science/achieving-fusion-ignition')).toBe('Lawrence Livermore');
    expect(sourceLabel('https://papers.nips.cc/paper_files/paper/2012/hash/x.html')).toBe('NeurIPS');
  });

  it('falls back to the bare host, or the raw text when it is not a URL', () => {
    expect(sourceLabel('https://www.example.org/page')).toBe('example.org');
    expect(sourceLabel('pas une adresse')).toBe('pas une adresse');
  });

  it('has a name for every source the museum cites', () => {
    for (const [, c] of entries) for (const url of c.sources) expect(sourceLabel(url)).not.toMatch(/\./);
  });
});
