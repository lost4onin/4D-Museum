/** A surreal, deadpan touch: at 3 am the guard's line wobbles in colours it does not have the right to. */

/** True from 03:00 to 03:59 local time. */
export const isDreamHour = (date: Date): boolean => date.getHours() === 3;

/** `?reve=1` lets anyone see it at a sane hour. */
export const dreamRequested = (search: string): boolean => new URLSearchParams(search).get('reve') === '1';

export const DREAM_COLORS: readonly string[] = ['#FF8FB1', '#FFC56E', '#9ED8EE', '#B7F0A8', '#D6B5FF'];

export interface DreamWord {
  text: string;
  color: string;
  /** Seconds of animation delay, so the words don't wobble in step. */
  delay: number;
}

/** Words with their colour and delay; spaces are kept so the line reads the same. */
export function dreamWords(line: string): DreamWord[] {
  return line
    .split(/(\s+)/)
    .filter((t) => t.length > 0)
    .map((text, i) => ({ text, color: DREAM_COLORS[Math.floor(i / 2) % DREAM_COLORS.length], delay: (Math.floor(i / 2) % 7) * -0.23 }));
}
