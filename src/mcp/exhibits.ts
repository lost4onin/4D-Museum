import { z } from 'zod';
import { EXHIBITS } from '@/content/exhibits';
import { orderedWorks, workDetail, workEntry } from '@/lib/seo/catalogue';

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

const entrySchema = z.object({
  id: z.string(),
  year: z.number(),
  yearLabel: z.string(),
  title: z.string(),
  domain: z.string(),
  kind: z.string(),
  period: z.string(),
  future: z.boolean(),
  tagline: z.string().nullable(),
  summary: z.string(),
  url: z.string(),
});

/** What `list_exhibits` returns as structured content. */
export const listExhibitsOutput = z.object({ count: z.number(), exhibits: z.array(entrySchema) });

/** What `get_exhibit` returns as structured content. */
export const getExhibitOutput = entrySchema.extend({
  where: z.string().nullable(),
  who: z.string().nullable(),
  story: z.string(),
  whyItMatters: z.string().nullable(),
  sources: z.array(z.string()),
  note: z.string().nullable(),
  provisional: z.boolean(),
});

type ToolText = {
  content: { type: 'text'; text: string }[];
  structuredContent?: Record<string, unknown>;
  isError?: boolean;
};

const failure = (message: string): ToolText => ({ content: [{ type: 'text', text: message }], isError: true });

const success = (value: Record<string, unknown>): ToolText => ({
  content: [{ type: 'text', text: JSON.stringify(value, null, 2) }],
  structuredContent: value,
});

/** `list_exhibits`: every exhibit in time order (the coda last), optionally within a year range or only the imagined ones. */
export function listExhibits({ fromYear = FIRST, toYear = LAST, futureOnly = false }: ListExhibitsInput): ToolText {
  if (fromYear > toYear) return failure('fromYear doit précéder toYear / fromYear must not be after toYear.');
  const found = orderedWorks()
    .filter((e) => e.year >= fromYear && e.year <= toYear && (!futureOnly || e.future))
    .map(workEntry);
  return success({ count: found.length, exhibits: found });
}

/** `get_exhibit`: the full cartel of one exhibit. */
export function getExhibit({ id }: GetExhibitInput): ToolText {
  const e = EXHIBITS.find((x) => x.id === id);
  if (!e) return failure(`Œuvre inconnue « ${id} ». Utilisez list_exhibits pour les identifiants / unknown id, call list_exhibits.`);
  return success({ ...workDetail(e), provisional: !e.story });
}
