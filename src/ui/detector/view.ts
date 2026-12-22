import type { AnalysisResult, Band, Claim, ClaimVerdict } from '@/modules/truth-lens/contract';
import { frenchTypography } from '@/modules/truth-lens/french';
import { BAND, bandOfScore } from './bands';

/** What the polite live region says when a result arrives, and nothing more. */
export function announcement(result: Pick<AnalysisResult, 'score' | 'band'>): string {
  return `Score ${result.score} sur 100, ${BAND[result.band].label}`;
}

/**
 * What the analysis does, in order. The server reports no progress while it works, so these steps are shown as a plain
 * list of what is going on, never as a bar or a checklist that ticks over by itself.
 */
export const LOADING_STAGES = [{ label: 'Lecture du texte' }, { label: 'Relevé des affirmations' }, { label: 'Calcul du score' }] as const;

/** The line under the steps: honest about the wait, since nothing tells how far along the server is. */
export const LOADING_NOTE = 'Le serveur ne signale pas son avancement : comptez de quelques secondes à une trentaine.';

/** The request gives up after this long: the route itself answers within 30 s. */
export const REQUEST_TIMEOUT_MS = 32_000;

/** The 0–100 spectrum's zones; « Incertain » sits outside it (confidence too low to place the text). */
export const ZONES: { band: Band; from: number; to: number }[] = [
  { band: 'trompeur', from: 0, to: 35 },
  { band: 'douteux', from: 35, to: 60 },
  { band: 'fiable', from: 60, to: 100 },
];

export const VERDICT: Record<ClaimVerdict, { label: string; band: Band }> = {
  etabli: { label: 'Établi', band: 'fiable' },
  plausible: { label: 'Plausible', band: 'fiable' },
  inverifiable: { label: 'Invérifiable', band: 'incertain' },
  douteux: { label: 'Douteux', band: 'douteux' },
  faux: { label: 'Faux', band: 'trompeur' },
};

/** Claims in reading order, numbered from 1: the number links a claim and its highlight. */
export function numberedClaims(claims: Claim[] = []): (Claim & { n: number })[] {
  return [...claims].sort((a, b) => a.start - b.start || b.end - a.end).map((c, i) => ({ ...c, n: i + 1 }));
}

export type Segment = { text: string } | { text: string; band: Band; n?: number };

/**
 * The analysed text cut into plain and highlighted segments. With claims (LLM answered), each claim is a numbered
 * highlight coloured by its verdict; without, the rules' evidence is highlighted, unnumbered, by criterion band.
 * Overlaps keep the first passage; offsets outside the text are ignored.
 */
export function segments(text: string, result: Pick<AnalysisResult, 'claims' | 'criteria'>): Segment[] {
  const claims = numberedClaims(result.claims);
  const marks = claims.length
    ? claims.map((c) => ({ start: c.start, end: c.end, band: VERDICT[c.verdict].band, n: c.n as number | undefined }))
    : result.criteria.flatMap((c) => c.evidence.map((e) => ({ start: e.start, end: e.end, band: bandOfScore(c.score), n: undefined })));
  const valid = marks.filter((m) => m.start >= 0 && m.end <= text.length && m.end > m.start).sort((a, b) => a.start - b.start);
  const out: Segment[] = [];
  let at = 0;
  for (const m of valid) {
    if (m.start < at) continue;
    if (m.start > at) out.push({ text: text.slice(at, m.start) });
    out.push(m.n === undefined ? { text: text.slice(m.start, m.end), band: m.band } : { text: text.slice(m.start, m.end), band: m.band, n: m.n });
    at = m.end;
  }
  if (at < text.length) out.push({ text: text.slice(at) });
  return out;
}

const pct = (x: number) => `${Math.round(x * 100)} %`;

/** « Comment le score est calculé », in plain words, for this result, typeset in French. */
export function explainScore(result: AnalysisResult): string[] {
  const sum = Math.round(result.criteria.reduce((t, c) => t + c.weight * c.score, 0));
  const facts = result.criteria.find((c) => c.id === 'faits');
  const lines = result.llmUsed
    ? [
        'Prisme relève les affirmations du texte et juge si chacune est plausible et vérifiable, d’après les connaissances largement documentées. Il ne consulte ni internet ni aucune base de données.',
        `Six critères de forme (sources, ton, affirmations absolues, chiffres, dates, cohérence) sont notés à la fois par des règles fixes et par l’IA. Les faits comptent pour ${pct(facts?.weight ?? 0.35)} du score, la forme pour le reste.`,
      ]
    : [
        'L’IA n’a pas répondu : seules des règles fixes ont noté la forme du texte (sources, ton, affirmations absolues, chiffres, dates, cohérence). Les faits eux-mêmes n’ont pas été jugés.',
      ];
  if (sum === result.score) {
    lines.push(`La moyenne pondérée des critères donne ${result.score} sur 100.`);
  } else {
    let why = 'aucune source n’est nommée et les faits ne sont pas tous établis';
    if (result.injection) why = 'le texte contient des instructions adressées au détecteur';
    else if (result.claims?.some((c) => c.verdict === 'faux')) why = 'une affirmation est contredite par les connaissances établies';
    else if (result.claims?.some((c) => c.verdict === 'douteux')) why = 'une affirmation est douteuse';
    else if (result.band === 'trompeur' && !result.llmUsed) why = 'le texte cumule des signaux d’alerte classiques';
    lines.push(`La moyenne pondérée des critères donne ${sum} ; une règle de prudence ramène le score à ${result.score}, ${/^[aeiouéè]/i.test(why) ? 'parce qu’' : 'parce que '}${why}.`);
  }
  lines.push(
    result.band === 'incertain'
      ? `Confiance ${pct(result.confidence)} : trop faible pour classer le texte, d’où « Incertain ».`
      : `Confiance ${pct(result.confidence)} : elle monte quand les règles et l’IA sont d’accord, et ne dépasse pas 75${' '}% quand rien ne permet de sourcer les affirmations.`,
  );
  return lines.map(frenchTypography);
}
