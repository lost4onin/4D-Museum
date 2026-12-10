import { EXHIBITS } from '@/content/exhibits';
import type { Exhibit } from '@/content/types';
import { KIND_LABEL, PERIODS } from '@/lib/layout/periods';
import { SITE_URL } from '@/lib/site';

/** The museum's works in time order, the coda (Prisme, « 2026 → 2046 ») last. */
export function orderedWorks(list: readonly Exhibit[] = EXHIBITS): Exhibit[] {
  return [...list].sort((a, b) => Number(!!a.final) - Number(!!b.final) || a.year - b.year);
}

export const periodOf = (year: number) => PERIODS.find((p) => year >= p.from && year <= p.to)?.name ?? '';

/** What a visitor reads in place of the year: « 2026 → 2046 » for the coda. */
export const yearText = (e: Pick<Exhibit, 'year' | 'yearLabel'>) => e.yearLabel ?? String(e.year);

export const workPath = (id: string) => `/visite/${id}`;
export const workUrl = (id: string, base: string = SITE_URL) => `${base}${workPath(id)}`;

/** One catalogue line: what the list endpoints, the MCP `list_exhibits` tool and llms.txt share. */
export function workEntry(e: Exhibit) {
  return {
    id: e.id,
    year: e.year,
    yearLabel: yearText(e),
    title: e.title,
    domain: e.domain ?? KIND_LABEL[e.kind],
    kind: KIND_LABEL[e.kind],
    period: periodOf(e.year),
    future: e.future,
    tagline: e.tagline ?? null,
    summary: e.summary,
    url: workPath(e.id),
  };
}

/** The full cartel of one work. */
export function workDetail(e: Exhibit) {
  return {
    ...workEntry(e),
    where: e.where || null,
    who: e.who || null,
    story: e.story || e.summary,
    whyItMatters: e.whyItMatters || null,
    sources: e.sources ?? [],
    note: e.future ? 'Souvenir du futur : œuvre imaginée, pas un fait. / Imagined future exhibit, not a fact.' : null,
  };
}

export type WorkEntry = ReturnType<typeof workEntry>;
export type WorkDetail = ReturnType<typeof workDetail>;
