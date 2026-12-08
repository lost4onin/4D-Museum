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
  /** Links to reputable sources (`sourceLabel` in `cartels.ts` names them). */
  sources?: string[];
  /** Short field label shown on the cartel instead of the kind (Santé, Espace, Climat…). */
  domain?: string;
  /** Shown instead of the year when the work is the coda, not a point in time (« 2026 → 2046 »). */
  yearLabel?: string;
  /** One-line tagline (the finale only). */
  tagline?: string;
  /** The line that frames the finale as the museum's coda. */
  coda?: string;
  /** Kept in the data, never shown (HANDOFF override 2). */
  theme?: string;
}
