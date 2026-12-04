export type ExhibitKind = 'sculpture' | 'painting' | 'gem' | 'logo' | 'lens' | 'model';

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
  /** Id of a procedural model in `src/models/` (kind 'model'). */
  model?: string;
  /** The team's own challenge project: its cartel opens the lie detector. */
  challenge?: boolean;
  /** Closes the road at 48 m, alone under the spotlight. */
  final?: boolean;
  image?: string;
  sources?: string[];
  /** Kept in the data, never shown (HANDOFF override 2). */
  theme?: string;
}
