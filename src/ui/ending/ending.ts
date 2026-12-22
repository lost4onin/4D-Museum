/** The closing card's logic: when it shows, how the time reads, what is shared. */
export const ENDING_FROM_P = 0.985;
/** The card waits a beat after the arrival so the spotlight can be seen first. */
export const ENDING_DELAY_MS = 3200;
/** Scrolling back below this re-arms the card for the next arrival. */
export const ENDING_REARM_P = 0.9;

export const MUSEUM_LINE = 'Les souvenirs ne s’effacent que si personne ne les visite.';

/** A step this small (in p) between two scroll events is walking; a bigger one is a jump (deep link, scrollbar, key End). */
export const WALK_STEP_MAX = 0.08;
/** The walk must cover this much of the road, in small steps (the rest may be jumped: End key, scrollbar), before the closing card is earned. */
export const WALK_NEEDED = 0.15;

/** Adds the step from `prev` to `next` to the distance really walked forwards; jumps and walking back add nothing. */
export function walkedAfter(walked: number, prev: number, next: number): number {
  const step = next - prev;
  return step > 0 && step <= WALK_STEP_MAX ? walked + step : walked;
}

export function shouldShowEnding(p: number, armed: boolean, busy: boolean): boolean {
  return armed && !busy && p >= ENDING_FROM_P;
}

/** « 4 min 12 s », « 38 s » or « 1 h 05 min » for a duration in ms. */
export function formatDuration(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const nb = '\u00A0';
  if (h > 0) return `${h}${nb}h${nb}${String(m).padStart(2, '0')}${nb}min`;
  if (m > 0) return `${m}${nb}min${nb}${String(s).padStart(2, '0')}${nb}s`;
  return `${s}${nb}s`;
}

export function shareText(seen: number, total: number): string {
  return `J’ai visité le Musée 2046 : ${seen}\u00A0/\u00A0${total} œuvres vues, de 2006 à 2046.`;
}

export type ShareResult = 'shared' | 'copied' | 'failed' | 'cancelled';

interface ShareEnv {
  nav?: Pick<Navigator, 'share' | 'clipboard'> & Partial<Navigator>;
  url: string;
}

/** Web Share API when there is one, the clipboard otherwise. */
export async function shareVisit(text: string, env: ShareEnv): Promise<ShareResult> {
  const nav = env.nav;
  if (nav && typeof nav.share === 'function') {
    try {
      await nav.share({ title: 'Musée 2046', text, url: env.url });
      return 'shared';
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled';
    }
  }
  try {
    await nav?.clipboard.writeText(`${text} ${env.url}`);
    return nav ? 'copied' : 'failed';
  } catch {
    return 'failed';
  }
}
