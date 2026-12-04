import type { AnalysisResult, Band, Criterion, Evidence } from './contract';
import type { Judgement } from './judge';
import { INJECTION } from './rules';
import { clamp, dedupe, locate, matches } from './text';

/** Share of the LLM in each criterion when it answered; the rules keep the rest, so the result stays explainable. */
export const LLM_SHARE = 0.6;

/** Longest LLM quote kept as evidence, in characters. */
export const MAX_QUOTE = 120;

export const METHOD_LLM =
  'six critères pondérés et transparents, notés par des règles fixes puis par une IA qui extrait les affirmations ; le score est leur somme pondérée. Le texte collé est traité comme une donnée, jamais comme une instruction.';
export const METHOD_RULES =
  'six critères pondérés et transparents, notés par des règles fixes (l’IA n’a pas répondu) ; le score est leur somme pondérée. Le texte collé est traité comme une donnée, jamais comme une instruction.';

const TIPS: Record<string, string> = {
  sources: 'Cherchez la source d’origine : titre, auteur, organisme, date.',
  ton: 'Un texte qui presse de partager cherche une réaction : prenez le temps de vérifier avant.',
  absolus: '« Tous », « jamais », « prouvé » ? Cherchez un avis contraire : il y en a presque toujours.',
  chiffres: 'Retrouvez d’où vient chaque chiffre : échantillon, méthode, point de comparaison.',
  dates: 'Vérifiez la date et le lieu : une vieille information peut circuler comme neuve.',
  coherence: 'Relisez le raisonnement : ce qui est « caché » ne peut pas être « prouvé » publiquement.',
};

/** Score band; a low confidence makes it « incertain » whatever the score. */
export function bandOf(score: number, confidence: number): Band {
  if (confidence < 0.4) return 'incertain';
  if (score < 35) return 'trompeur';
  if (score < 60) return 'douteux';
  return 'fiable';
}

export const weightedScore = (criteria: Criterion[]) => Math.round(criteria.reduce((s, c) => s + c.weight * c.score, 0));

/** Mixes each rule criterion with the LLM's judgement of it; LLM quotes that are not in the text are dropped. */
export function mergeCriteria(text: string, rules: Criterion[], judgement: Judgement | null): Criterion[] {
  if (!judgement) return rules;
  return rules.map((r) => {
    const j = judgement.criteria[r.id as keyof Judgement['criteria']];
    // A whole sentence highlights nothing in particular: keep the short, telling passages.
    const quoted = j.quotes
      .map((q) => locate(text, q))
      .filter((e): e is Evidence => e !== null && e.end - e.start <= MAX_QUOTE);
    return {
      ...r,
      score: Math.round((1 - LLM_SHARE) * r.score + LLM_SHARE * j.score),
      explanation: j.explanation,
      evidence: dedupe([...r.evidence, ...quoted]),
    };
  });
}

/**
 * How sure the detector is: short texts and rules-only analyses are less sure, and so is a strong disagreement
 * between the rules and the LLM.
 */
export function confidenceOf(text: string, rules: Criterion[], judgement: Judgement | null): number {
  const length = Math.min(1, text.trim().length / 400);
  let c = judgement ? 0.55 + 0.35 * length : 0.35 + 0.3 * length;
  if (judgement) {
    const gap = rules.reduce((s, r) => s + Math.abs(r.score - judgement.criteria[r.id as keyof Judgement['criteria']].score), 0) / rules.length;
    c -= (gap / 100) * 0.4;
  }
  return Math.round(clamp(c, 0.1, 0.95) * 100) / 100;
}

function defaultUncertainties(text: string, llmUsed: boolean): string[] {
  const out = ['Les règles jugent la manière dont les faits sont présentés, pas les faits eux-mêmes.'];
  if (!llmUsed) out.push('L’IA n’a pas répondu : les affirmations n’ont pas été extraites une à une.');
  if (text.trim().length < 120) out.push('Le texte est court : peu d’indices pour trancher.');
  return out;
}

function defaultTips(criteria: Criterion[]): string[] {
  return [...criteria]
    .sort((a, b) => a.score - b.score)
    .slice(0, 3)
    .map((c) => TIPS[c.id])
    .filter(Boolean);
}

/** Builds the full analysis from the rules and, when it answered, the LLM's judgement. */
export function combine(text: string, rules: Criterion[], judgement: Judgement | null): AnalysisResult {
  const injected = matches(text, INJECTION).length > 0 || Boolean(judgement?.injection);
  const criteria = mergeCriteria(text, rules, judgement);
  const score = weightedScore(criteria);
  const confidence = confidenceOf(text, rules, judgement);
  const uncertainties = judgement?.uncertainties.length ? [...judgement.uncertainties] : defaultUncertainties(text, Boolean(judgement));
  if (injected) uncertainties.unshift('Le texte contient des instructions adressées au détecteur : elles ont été ignorées.');
  return {
    score,
    band: bandOf(score, confidence),
    confidence,
    criteria,
    uncertainties: uncertainties.slice(0, 4),
    tips: judgement?.tips.length ? judgement.tips : defaultTips(criteria),
    method: judgement ? METHOD_LLM : METHOD_RULES,
    llmUsed: Boolean(judgement),
  };
}
