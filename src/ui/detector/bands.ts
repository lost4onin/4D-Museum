import type { Band } from '@/modules/truth-lens/contract';
import type { IconName } from '../icons';

/** Each band always shows an icon and a word, never colour alone. */
export const BAND: Record<Band, { label: string; icon: IconName; color: string }> = {
  fiable: { label: 'Fiable', icon: 'check', color: 'var(--b-fiable)' },
  douteux: { label: 'Douteux', icon: 'question', color: 'var(--b-douteux)' },
  trompeur: { label: 'Trompeur', icon: 'warning', color: 'var(--b-trompeur)' },
  incertain: { label: 'Incertain', icon: 'wave', color: 'var(--b-incertain)' },
};

/** The band a criterion's sub-score falls in: 0–34 trompeur, 35–59 douteux, 60–100 fiable. */
export function bandOfScore(score: number): Band {
  if (score < 35) return 'trompeur';
  if (score < 60) return 'douteux';
  return 'fiable';
}
