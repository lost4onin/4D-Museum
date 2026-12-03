export type ExhibitKind = 'sculpture' | 'painting' | 'gem' | 'logo' | 'lens';

export interface Exhibit {
  id: string;
  year: number;
  kind: ExhibitKind;
  title: string;
  summary: string;
  where: string;
  who: string;
  story: string;
  whyItMatters: string;
  /** Year after 2026: shown as a fading "souvenir du futur". */
  future: boolean;
  /** Gradient variant for paintings. */
  canvas?: 'A' | 'B' | 'C';
  model?: string;
  image?: string;
  sources?: string[];
  /** Kept in the data, never shown (HANDOFF override 2). */
  theme?: string;
}
