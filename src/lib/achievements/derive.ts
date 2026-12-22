import type { AchievementEvent } from './types';

/** Pages of the site. Any other path is a room that does not exist. */
const KNOWN_ROOTS = ['/visite', '/gardien', '/detecteur', '/mcp', '/livre-dor', '/confidentialite', '/admin', '/api'];

/** A year read from the start of an exhibit id (« 2030-ville-eponge » → 2030). */
export function yearOfId(id: string): number | undefined {
  const year = Number.parseInt(id.slice(0, 4), 10);
  return Number.isFinite(year) ? year : undefined;
}

/** Travelling at least this many years in one go counts as a long journey. */
export const LONG_TRAVEL_YEARS = 20;

const isKnownPath = (path: string): boolean =>
  path === '/' || KNOWN_ROOTS.some((root) => path === root || path.startsWith(`${root}/`));

/** The event itself, then the facts that can be read from it. Emitters stay unaware of achievements. */
export function deriveEvents(event: AchievementEvent): AchievementEvent[] {
  switch (event.type) {
    case 'page.viewed': {
      const out: AchievementEvent[] = [event];
      if (event.path === '/visite' || event.path.startsWith('/visite/')) out.push({ type: 'visite.opened' });
      if (event.path === '/mcp') out.push({ type: 'mcp.page.viewed' });
      if (!isKnownPath(event.path)) out.push({ type: 'page.missing', path: event.path });
      return out;
    }
    case 'travel.started': {
      const from = yearOfId(event.from);
      const to = yearOfId(event.to);
      if (from === undefined || to === undefined) return [event];
      const span = Math.abs(to - from);
      return span >= LONG_TRAVEL_YEARS ? [event, { type: 'travel.long', span }] : [event];
    }
    default:
      return [event];
  }
}
