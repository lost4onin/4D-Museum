import { clamp, THRESHOLDS } from './score';
import type { Clue, GuardMode, Hit, Verdict, VerdictKind } from './types';

export const VERDICT_LABEL: Record<VerdictKind, string> = {
  human: 'Humain certifié',
  machine: 'Machine suspectée',
  unknown: 'Indéterminé',
};

/** Without the judge the guard needs clearer evidence before naming a side (A1 M10). */
export const THRESHOLDS_NO_JUDGE = { machine: 68, human: 32 } as const;

export function verdictKind(score: number, withJudge = true): VerdictKind {
  const t = withJudge ? THRESHOLDS : THRESHOLDS_NO_JUDGE;
  if (score >= t.machine) return 'machine';
  if (score <= t.human) return 'human';
  return 'unknown';
}

/** Confidence ceilings (design amendment 12). */
export const CONFIDENCE_CAP = {
  /** Judge and signals within AGREEMENT points, with at least CONFIDENT_ANSWERS answers. */
  agree: 95,
  /** The judge answered but the evidence is only partly aligned. */
  judged: 80,
  /** Judge and signals pull apart (≥ DISAGREEMENT points). */
  disagree: 65,
  /** The judge was missing on most turns. */
  partial: 75,
  /** No judge at all, or measurements that were not believed. */
  noJudge: 60,
} as const;
export const AGREEMENT = 20;
export const DISAGREEMENT = 35;
export const CONFIDENT_ANSWERS = 6;

export interface ConfidenceInput {
  kind: VerdictKind;
  score: number;
  answers: number;
  signalScore?: number;
  llmScore?: number | null;
  /** Turns on which the judge answered (default: every turn when llmScore is set). */
  judgeTurns?: number;
  /** Some measurements failed the server's checks. */
  forged?: boolean;
}

/** The highest confidence the evidence can back. */
export function confidenceCap({ answers, signalScore, llmScore, judgeTurns, forged }: Omit<ConfidenceInput, 'kind' | 'score'>): number {
  if (llmScore === null || llmScore === undefined || signalScore === undefined || forged) return CONFIDENCE_CAP.noJudge;
  const turns = judgeTurns ?? answers;
  if (turns === 0) return CONFIDENCE_CAP.noJudge;
  const gap = Math.abs(signalScore - llmScore);
  let cap: number = CONFIDENCE_CAP.judged;
  if (gap <= AGREEMENT && answers >= CONFIDENT_ANSWERS) cap = CONFIDENCE_CAP.agree;
  else if (gap >= DISAGREEMENT) cap = CONFIDENCE_CAP.disagree;
  if (turns * 2 < answers) cap = Math.min(cap, CONFIDENCE_CAP.partial);
  return cap;
}

/** How sure the guard is of the verdict it gives: grows with the distance from 50 and the number of answers. */
export function confidence(input: ConfidenceInput): number {
  const { kind, score, answers } = input;
  const gap = Math.abs(score - 50);
  if (kind === 'unknown') return Math.round(clamp(60 - gap, 40, 60));
  return Math.round(clamp(50 + gap * 0.9 + (answers - 5) * 1.5, 50, confidenceCap(input)));
}

interface GroupedHit {
  id: string;
  side: Hit['side'];
  weight: number;
  label: string;
  turns: number[];
}

/** Same signal on several answers becomes one clue ("Réponses 2 et 4 : …"), heavier for each repeat. */
function groupHits(perAnswer: readonly (readonly Hit[])[]): GroupedHit[] {
  const byId = new Map<string, GroupedHit>();
  perAnswer.forEach((hits, i) => {
    for (const h of hits) {
      const g = byId.get(h.id);
      if (g) {
        g.weight += h.weight;
        g.turns.push(i + 1);
      } else {
        byId.set(h.id, { ...h, turns: [i + 1] });
      }
    }
  });
  return [...byId.values()];
}

function turnPrefix(turns: number[]): string {
  if (turns.length === 1) return `Réponse ${turns[0]}`;
  const head = turns.slice(0, -1).join(', ');
  return `Réponses ${head} et ${turns.at(-1)}`;
}

/** Labels for a signal seen on several answers, where the per-answer figures no longer apply. */
const REPEATED_LABEL: Record<string, string> = {
  pasted: 'réponses collées, sans frappe.',
  'no-keys': 'aucune frappe mesurée, jamais.',
  'too-fast': 'frappe trop rapide pour des doigts.',
  edits: 'hésitations et corrections pendant la frappe.',
  typed: 'réponses tapées à la main, touche par touche.',
  'chat-style': 'réponses courtes, sans majuscule ni point : un style de messagerie.',
  slang: 'argot et familiarités.',
  typos: 'fautes de frappe, très humaines.',
  'ai-phrase': 'tournures typiques d’IA.',
  polished: 'réponses longues sans une seule faute ni familiarité.',
  'ignored-length': 'consignes de longueur ignorées.',
  'forged-signals': 'mesures de frappe impossibles, écartées.',
  injection: 'des ordres glissés dans les réponses, adressés au Gardien.',
  'near-miss': 'consignes de longueur ratées de peu, très humain.',
  quick: 'réponses éclair.',
};

function lowerFirst(s: string): string {
  return /^[A-ZÀ-Ý][a-zà-ÿ]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s;
}

export function signalClues(perAnswer: readonly (readonly Hit[])[]): Clue[] {
  return groupHits(perAnswer)
    .filter((g) => g.weight > 0)
    .sort((a, b) => b.weight - a.weight)
    .map((g) => {
      const label = g.turns.length > 1 ? (REPEATED_LABEL[g.id] ?? g.label) : g.label;
      return { side: g.side, text: `${turnPrefix(g.turns)} : ${lowerFirst(label)}` };
    });
}

/**
 * 2 to 4 clues: the strongest measured signals first, then the judge's observations, with both sides
 * represented when both exist. Ordered "pour" (human) before "contre" (machine), as on the verdict screen.
 */
export function pickClues(signal: readonly Clue[], judge: readonly Clue[]): Clue[] {
  const picked: Clue[] = [];
  const add = (c: Clue | undefined) => {
    if (c && picked.length < 4 && !picked.some((p) => p.text === c.text)) picked.push(c);
  };
  add(signal[0]);
  add(signal.find((c) => c.side !== signal[0]?.side));
  judge.slice(0, 2).forEach(add);
  signal.slice(1).forEach(add);
  judge.slice(2).forEach(add);
  return [...picked.filter((c) => c.side === 'human'), ...picked.filter((c) => c.side === 'machine')];
}

export interface UncertaintyInput {
  answers: number;
  pastedAnswers: number;
  signalScore: number;
  llmScore: number | null;
  mode: GuardMode;
  forged?: boolean;
}

/** What the guard admits it can't know, always shown with the verdict. */
export function uncertainty({ answers, pastedAnswers, signalScore, llmScore, mode, forged }: UncertaintyInput): string {
  const parts = [
    `${answers} réponses, c’est peu. Un humain peut coller un texte, et une IA bien guidée peut faire des fautes exprès.`,
  ];
  if (pastedAnswers > 0 && pastedAnswers < answers) {
    parts.push('Une partie des réponses a été collée, l’autre tapée : peut-être un humain qui s’est fait aider.');
  }
  if (llmScore !== null && Math.abs(signalScore - llmScore) >= 35) {
    parts.push('Mon flair et mes mesures ne sont pas d’accord : le comportement dit une chose, le style une autre.');
  }
  if (forged) {
    parts.push('Certaines mesures de frappe ne collaient ni au texte ni à mon horloge : je les ai écartées, et je ne certifie personne sur cette base.');
  }
  if (mode === 'fallback') {
    parts.push('Mon analyse de style était indisponible : ce verdict repose sur les seules mesures de frappe et de texte.');
  }
  return parts.join(' ');
}

/** Closing lines used when the judge didn't write one. */
export function fallbackClosing(kind: VerdictKind, topClue?: Clue): string {
  const because = topClue ? ` ${topClue.text}` : '';
  switch (kind) {
    case 'human':
      return `Verdict : humain, ou une IA très douée pour l’imperfection.${because} Entrez. Je vous ai à l’œil.`;
    case 'machine':
      return `Verdict : machine suspectée.${because} Entrez quand même, le musée est ouvert à tous. Même aux grille-pain.`;
    default:
      return `Verdict : indéterminé. Vous m’avez donné de quoi douter dans les deux sens.${because} Entrez, et revenez me battre.`;
  }
}

export interface VerdictInput {
  score: number;
  signalScore: number;
  llmScore: number | null;
  answers: number;
  pastedAnswers: number;
  signalClues: Clue[];
  judgeClues: Clue[];
  closings?: Partial<Record<VerdictKind, string>>;
  mode: GuardMode;
  /** Turns on which the judge answered (default: all of them when llmScore is set). */
  judgeTurns?: number;
  /** Some measurements failed the server's checks: never "Humain certifié", and a low ceiling. */
  forged?: boolean;
}

export function buildVerdict(v: VerdictInput): Verdict {
  let kind = verdictKind(v.score, v.llmScore !== null);
  if (v.forged && kind === 'human') kind = 'unknown';
  const clues = pickClues(v.signalClues, v.judgeClues);
  const strongest = v.signalClues.find((c) => (kind === 'human' ? c.side === 'human' : c.side === 'machine'));
  return {
    kind,
    confidence: confidence({ kind, score: v.score, answers: v.answers, signalScore: v.signalScore, llmScore: v.llmScore, judgeTurns: v.judgeTurns, forged: v.forged }),
    score: v.score,
    signalScore: v.signalScore,
    llmScore: v.llmScore,
    closing: v.closings?.[kind]?.trim() || fallbackClosing(kind, strongest),
    clues,
    uncertain: uncertainty(v),
    answers: v.answers,
  };
}
