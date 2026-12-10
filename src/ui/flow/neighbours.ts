import type { Exhibit } from '@/content/types';

/** The works in visiting order: by year, the final one (the coda) always last. */
export function visitingOrder(list: readonly Exhibit[]): Exhibit[] {
  return [...list].sort((a, b) => Number(Boolean(a.final)) - Number(Boolean(b.final)) || a.year - b.year);
}

/** The work before and after `id` in visiting order, or undefined at either end. */
export function neighbours(list: readonly Exhibit[], id: string): { prev?: Exhibit; next?: Exhibit } {
  const ordered = visitingOrder(list);
  const i = ordered.findIndex((e) => e.id === id);
  if (i < 0) return {};
  return { prev: ordered[i - 1], next: ordered[i + 1] };
}
