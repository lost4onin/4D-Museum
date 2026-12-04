import { describe, expect, it } from 'vitest';
import { EXHIBITS } from '@/content/exhibits';
import { getExhibit, getExhibitInput, listExhibits, listExhibitsInput } from './exhibits';

const json = (r: { content: { text: string }[] }) => JSON.parse(r.content[0].text);

describe('list_exhibits', () => {
  it('lists the whole collection in time order by default', () => {
    const { count, exhibits } = json(listExhibits({}));
    expect(count).toBe(EXHIBITS.length);
    const years = exhibits.map((e: { year: number }) => e.year);
    expect(years).toEqual([...years].sort((a, b) => a - b));
    expect(exhibits[0]).toMatchObject({ id: 'mise-en-service-du-lhc', kind: 'Tableau', period: 'LES DÉBUTS' });
    expect(exhibits[0].url).toBe('/visite/mise-en-service-du-lhc');
  });

  it('filters by year range and by souvenirs du futur', () => {
    const range = json(listExhibits({ fromYear: 2016, toYear: 2025 })).exhibits;
    expect(range.every((e: { year: number }) => e.year >= 2016 && e.year <= 2025)).toBe(true);
    const future = json(listExhibits({ futureOnly: true })).exhibits;
    expect(future.length).toBeGreaterThan(0);
    expect(future.every((e: { future: boolean }) => e.future)).toBe(true);
  });

  it('reports a reversed range as an error', () => {
    expect(listExhibits({ fromYear: 2030, toYear: 2010 }).isError).toBe(true);
  });

  it('rejects years outside the museum', () => {
    expect(listExhibitsInput.safeParse({ fromYear: 1999 }).success).toBe(false);
    expect(listExhibitsInput.safeParse({ toYear: 2046.5 }).success).toBe(false);
  });
});

describe('get_exhibit', () => {
  it('returns the full cartel', () => {
    const e = json(getExhibit({ id: 'accord-de-paris' }));
    expect(e).toMatchObject({ title: 'Accord de Paris', year: 2015, where: 'Paris, COP21', provisional: false });
    expect(e.sources).toEqual(['unfccc.int, Accord de Paris (2015)']);
    expect(e.note).toBeUndefined();
  });

  it('marks placeholders and imagined exhibits', () => {
    const e = json(getExhibit({ id: 'internet-pour-toute-l-humanite' }));
    expect(e.provisional).toBe(true);
    expect(e.story).toBe(e.summary);
    expect(e.where).toBeNull();
    expect(e.note).toMatch(/imagined/);
  });

  it('answers an unknown id with an error that points to list_exhibits', () => {
    const r = getExhibit({ id: 'inconnue' });
    expect(r.isError).toBe(true);
    expect(r.content[0].text).toMatch(/list_exhibits/);
  });

  it('only accepts slug-shaped ids', () => {
    expect(getExhibitInput.safeParse({ id: '../etc/passwd' }).success).toBe(false);
    expect(getExhibitInput.safeParse({ id: '' }).success).toBe(false);
    expect(getExhibitInput.safeParse({ id: 'x'.repeat(81) }).success).toBe(false);
    expect(getExhibitInput.safeParse({ id: 'accord-de-paris' }).success).toBe(true);
  });
});
