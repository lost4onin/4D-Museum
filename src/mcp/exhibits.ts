import { z } from 'zod';
import { EXHIBITS } from '@/content/exhibits';
import type { Exhibit } from '@/content/types';
import { KIND_LABEL, PERIODS } from '@/lib/layout/periods';

const FIRST = 2006;
const LAST = 2046;

export const listExhibitsInput = z.object({
  fromYear: z.number().int().min(FIRST).max(LAST).optional().describe('Première année incluse / first year included (2006–2046)'),
  toYear: z.number().int().min(FIRST).max(LAST).optional().describe('Dernière année incluse / last year included (2006–2046)'),
  futureOnly: z.boolean().optional().describe('Seulement les « souvenirs du futur » / only imagined future exhibits'),
});

export const getExhibitInput = z.object({
  id: z
    .string()
    .min(1)
    .max(80)
    .regex(/^[a-z0-9-]+$/, 'id en minuscules, chiffres et tirets / lowercase, digits and dashes')
    .describe('Identifiant donné par list_exhibits / id from list_exhibits'),
});

export type ListExhibitsInput = z.infer<typeof listExhibitsInput>;
export type GetExhibitInput = z.infer<typeof getExhibitInput>;

type ToolText = { content: { type: 'text'; text: string }[]; isError?: boolean };

const text = (value: unknown, isError = false): ToolText => ({
  content: [{ type: 'text', text: typeof value === 'string' ? value : JSON.stringify(value, null, 2) }],
  ...(isError ? { isError } : {}),
});

const periodOf = (year: number) => PERIODS.find((p) => year >= p.from && year <= p.to)?.name ?? '';

/** The museum's catalogue entry for one exhibit, as the AI reads it. */
function entry(e: Exhibit) {
  return {
    id: e.id,
    year: e.year,
    title: e.title,
    kind: KIND_LABEL[e.kind],
    period: periodOf(e.year),
    future: e.future,
    summary: e.summary,
    url: `/visite/${e.id}`,
  };
}

/** `list_exhibits`: every exhibit in time order, optionally within a year range or only the imagined ones. */
export function listExhibits({ fromYear = FIRST, toYear = LAST, futureOnly = false }: ListExhibitsInput): ToolText {
  if (fromYear > toYear) return text('fromYear doit précéder toYear / fromYear must not be after toYear.', true);
  const found = [...EXHIBITS]
    .sort((a, b) => a.year - b.year)
    .filter((e) => e.year >= fromYear && e.year <= toYear && (!futureOnly || e.future))
    .map(entry);
  return text({ count: found.length, exhibits: found });
}

/** `get_exhibit`: the full cartel of one exhibit. */
export function getExhibit({ id }: GetExhibitInput): ToolText {
  const e = EXHIBITS.find((x) => x.id === id);
  if (!e) return text(`Œuvre inconnue « ${id} ». Utilisez list_exhibits pour les identifiants / unknown id, call list_exhibits.`, true);
  return text({
    ...entry(e),
    where: e.where || null,
    who: e.who || null,
    story: e.story || e.summary,
    whyItMatters: e.whyItMatters || null,
    sources: e.sources ?? [],
    provisional: !e.story,
    note: e.future ? 'Souvenir du futur : œuvre imaginée, pas un fait / imagined, not a fact.' : undefined,
  });
}
