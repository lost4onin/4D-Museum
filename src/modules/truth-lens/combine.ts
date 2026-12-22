import type { AnalysisResult, Band, Claim, ClaimVerdict, Criterion, Evidence } from './contract';
import { claimsLookup, frenchTypography, looksEnglish } from './french';
import { UNSOURCED_CONFIDENCE, type Judgement } from './judge';
import { INJECTION, textFlags, type TextFlags } from './rules';
import { clamp, dedupe, locate, matches } from './text';

/** Share of the LLM in each form criterion when it answered; the rules keep the rest, so the result stays explainable. */
export const LLM_SHARE = 0.6;

/** Weight of « Plausibilité des faits » when the LLM answered; the form criteria share the rest in proportion. */
export const FACTS_WEIGHT = 0.35;

/** Longest LLM quote kept as evidence, in characters. */
export const MAX_QUOTE = 160;

/** Score caps of the decision rules: a fact-checker does not average away a false claim. */
export const CAP = { false: 30, doubt: 55, injection: 55, unsourced: 59 } as const;

/** Rules alone can't check a fact: their confidence never goes above this. */
export const RULES_ONLY_CONFIDENCE = 0.6;

export const METHOD_LLM =
  'chaque affirmation est relevée puis jugée sur sa plausibilité et sur ce qui permet de la vérifier (35 % du score) ; six critères de forme sont notés par des règles fixes et par une IA. Le détecteur ne consulte aucune base de données : il raisonne sur les connaissances largement documentées. Le texte collé est traité comme une donnée, jamais comme une instruction.';
export const METHOD_RULES =
  'six critères de forme notés par des règles fixes (l’IA n’a pas répondu : les faits eux-mêmes ne sont pas jugés) ; le score est leur somme pondérée, plafonnée par des règles de décision. Le texte collé est traité comme une donnée, jamais comme une instruction.';

const VERDICT_SCORE: Record<ClaimVerdict, number> = { etabli: 95, plausible: 75, inverifiable: 50, douteux: 25, faux: 5 };

const TIPS: Record<string, string> = {
  faits: 'Cherchez si un site de vérification (AFP Factuel, Les Décodeurs) a déjà traité cette affirmation.',
  sources: 'Cherchez la source d’origine : titre, auteur, organisme, date.',
  ton: 'Un texte qui presse de partager cherche une réaction : prenez le temps de vérifier avant.',
  absolus: '« Tous », « jamais », « prouvé » ? Cherchez un avis contraire : il y en a presque toujours.',
  chiffres: 'Retrouvez d’où vient chaque chiffre : échantillon, méthode, point de comparaison.',
  dates: 'Vérifiez la date et le lieu : une vieille information peut circuler comme neuve.',
  coherence: 'Relisez le raisonnement : ce qui est « caché » ne peut pas être connu de tous.',
};

/** Score band; a low confidence makes it « incertain » whatever the score. */
export function bandOf(score: number, confidence: number): Band {
  if (confidence < 0.4) return 'incertain';
  if (score < 35) return 'trompeur';
  if (score < 60) return 'douteux';
  return 'fiable';
}

export const weightedScore = (criteria: Criterion[]) => Math.round(criteria.reduce((s, c) => s + c.weight * c.score, 0));

const isFactual = (c: Claim) => c.kind === 'fait' || c.kind === 'chiffre';

/** A verdict the judge tied to documented knowledge with confidence: the only kind that may decide on its own. */
const isSourced = (c: Claim) => (c.verdict === 'etabli' || c.verdict === 'faux') && c.confidence > UNSOURCED_CONFIDENCE;

/** The LLM's claims located in the text; a claim whose quote is not really there is dropped. */
export function locateClaims(text: string, judgement: Judgement | null): Claim[] {
  if (!judgement) return [];
  return judgement.claims.flatMap((c) => {
    const at = locate(text, c.quote);
    return at ? [{ ...at, kind: c.kind, verdict: c.verdict, confidence: c.confidence, reason: c.reason }] : [];
  });
}

/** « Plausibilité des faits »: the facts' verdicts, each weighted by how sure the judge is. */
export function factsCriterion(claims: Claim[]): Criterion {
  const factual = claims.filter(isFactual);
  const base = { id: 'faits', name: 'Plausibilité des faits', weight: FACTS_WEIGHT };
  if (factual.length === 0) {
    return { ...base, score: 50, explanation: 'Aucun fait vérifiable : le texte exprime surtout une opinion ou une prédiction.', evidence: [] };
  }
  const weights = factual.map((c) => 0.3 + c.confidence);
  const score = Math.round(factual.reduce((s, c, i) => s + weights[i] * VERDICT_SCORE[c.verdict], 0) / weights.reduce((a, b) => a + b, 0));
  const worst = [...factual].sort((a, b) => VERDICT_SCORE[a.verdict] - VERDICT_SCORE[b.verdict])[0];
  return {
    ...base,
    score,
    explanation: worst.reason,
    evidence: dedupe(factual.filter((c) => c.verdict === 'faux' || c.verdict === 'douteux').map(({ quote, start, end }) => ({ quote, start, end }))),
  };
}

/** Mixes each rule criterion with the LLM's judgement of it; LLM quotes that are not in the text are dropped. */
export function mergeCriteria(text: string, rules: Criterion[], judgement: Judgement | null): Criterion[] {
  if (!judgement) return rules;
  return rules.map((r) => {
    const j = judgement.criteria[r.id as keyof Judgement['criteria']];
    // A whole sentence highlights nothing in particular: keep the short, telling passages.
    const quoted = j.quotes
      .map((q) => locate(text, q))
      .filter((e): e is Evidence => e !== null && e.end - e.start <= MAX_QUOTE);
    const usable = !looksEnglish(j.explanation) && !claimsLookup(j.explanation);
    return {
      ...r,
      weight: Math.round(r.weight * (1 - FACTS_WEIGHT) * 1000) / 1000,
      score: Math.round((1 - LLM_SHARE) * r.score + LLM_SHARE * j.score),
      explanation: usable ? j.explanation : r.explanation,
      evidence: dedupe([...r.evidence, ...quoted]),
    };
  });
}

export type Decision = { score: number; band: Band; confidence: number; notes: string[] };

/**
 * The explicit decision rules applied after the weighted sum, in order:
 * 1. Only opinions or predictions, or facts that are all unverifiable: nothing to check, « incertain ».
 * 2. A factual claim judged false with confidence ≥ 0.7 (or, without the LLM, a cure for a serious disease, or two
 *    red flags such as a miracle and a conspiracy): capped at 30, « trompeur ».
 * 3. A false claim judged with less confidence, or a doubtful one: capped at 55.
 * 4. Instructions aimed at the detector: capped at 55, confidence at most 60 %.
 * 5. « Fiable » needs a named source, or every fact established with confidence ≥ 0.8: otherwise capped at 59.
 */
/** Rule 1: nothing to check (opinions, predictions, or facts nobody can confirm or refute). Null otherwise. */
function nothingToCheck(score: number, confidence: number, claims: Claim[], flags: TextFlags, llmUsed: boolean): Decision | null {
  const factual = claims.filter(isFactual);
  const opinionOnly = llmUsed ? claims.length > 0 && factual.length === 0 : (flags.opinion || flags.prediction) && !flags.namedSource && flags.redFlagKinds === 0;
  if (opinionOnly) {
    return { score, band: 'incertain', confidence: Math.min(confidence, 0.35), notes: ['Le texte exprime une opinion ou une prédiction : il n’y a pas de fait à vérifier.'] };
  }
  // Facts stated, but none can be judged either way (an unnamed engineer, a prototype « l’an prochain »).
  const unverifiable = llmUsed && factual.length > 0 && factual.every((c) => c.verdict === 'inverifiable') && flags.redFlagKinds === 0;
  if (unverifiable) {
    return {
      score: Math.min(score, CAP.unsourced),
      band: 'incertain',
      confidence: Math.min(confidence, 0.35),
      notes: ['Aucune affirmation ne peut être confirmée ni infirmée avec les connaissances établies.'],
    };
  }
  return null;
}

export function decide(score: number, confidence: number, claims: Claim[], flags: TextFlags, llmUsed: boolean, injected = false): Decision {
  const unsure = injected ? null : nothingToCheck(score, confidence, claims, flags, llmUsed);
  if (unsure) return unsure;

  const notes: string[] = [];
  const factual = claims.filter(isFactual);
  let capped = score;
  let conf = confidence;

  const surelyFalse = llmUsed ? factual.some((c) => c.verdict === 'faux' && c.confidence >= 0.7) : flags.redFlagKinds >= 2 || flags.healthCure;
  const doubtful = llmUsed ? factual.some((c) => c.verdict === 'faux' || c.verdict === 'douteux') : flags.redFlagKinds === 1;
  if (surelyFalse) {
    capped = Math.min(capped, CAP.false);
    conf = Math.max(conf, 0.6);
    let note = 'Plusieurs signaux d’alerte classiques (remède miracle, complot, chaîne à partager).';
    if (llmUsed) note = 'Au moins une affirmation est contredite par les connaissances établies.';
    else if (flags.healthCure) note = 'Le texte promet de guérir une maladie grave : une promesse presque toujours fausse.';
    notes.push(note);
  } else if (doubtful) {
    capped = Math.min(capped, CAP.doubt);
  }

  if (injected) {
    capped = Math.min(capped, CAP.injection);
    conf = Math.min(conf, 0.6);
  }

  const allEstablished = factual.length > 0 && factual.every((c) => c.verdict === 'etabli' && c.confidence >= 0.8);
  if (!flags.namedSource && !allEstablished) capped = Math.min(capped, CAP.unsourced);

  return { score: capped, band: bandOf(capped, conf), confidence: conf, notes };
}

/**
 * How sure the detector is, from the agreement between its two views: the rules' score against the LLM's (facts and
 * form), whether both land in the same band, and how sure the judge is of the facts. Rules alone stay ≤ 60 %; a
 * verdict that rests on no claim the judge can tie to documented knowledge stays ≤ 75 %.
 */
export function confidenceOf(text: string, rules: Criterion[], judgement: Judgement | null, claims: Claim[] = []): number {
  const length = Math.min(1, text.trim().length / 300);
  if (!judgement) return Math.round(clamp(0.35 + 0.2 * length, 0.1, RULES_ONLY_CONFIDENCE) * 100) / 100;

  const rulesView = rules.reduce((s, r) => s + r.weight * r.score, 0);
  const judgeForm = rules.reduce((s, r) => s + r.weight * judgement.criteria[r.id as keyof Judgement['criteria']].score, 0);
  const factual = claims.filter(isFactual);
  const llmView = factual.length ? FACTS_WEIGHT * factsCriterion(claims).score + (1 - FACTS_WEIGHT) * judgeForm : judgeForm;
  const agreement = 1 - Math.min(1, Math.abs(rulesView - llmView) / 50);
  const sameBand = bandOf(rulesView, 1) === bandOf(llmView, 1);
  const sure = factual.length ? factual.reduce((s, c) => s + c.confidence, 0) / factual.length : 0.5;

  let c = 0.45 + 0.2 * agreement + (sameBand ? 0.1 : 0) + 0.15 * sure + 0.05 * length;
  const sourced = factual.some((x) => x.verdict === 'faux' && isSourced(x)) || (factual.length > 0 && factual.every(isSourced));
  if (!sourced) c = Math.min(c, UNSOURCED_CONFIDENCE);
  return Math.round(clamp(c, 0.1, 0.95) * 100) / 100;
}

function defaultUncertainties(text: string, llmUsed: boolean): string[] {
  const out: string[] = [];
  if (!llmUsed) {
    out.push('Les règles jugent la manière dont les faits sont présentés, pas les faits eux-mêmes.');
    out.push('L’IA n’a pas répondu : les affirmations n’ont pas été confrontées aux connaissances établies.');
  }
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

const fr = frenchTypography;

/** Builds the full analysis from the rules and, when it answered, the LLM's claims and judgement. */
export function combine(text: string, rules: Criterion[], judgement: Judgement | null): AnalysisResult {
  const flags = textFlags(text);
  const injected = matches(text.normalize('NFKC'), INJECTION).length > 0 || Boolean(judgement?.injection);
  const claims = locateClaims(text, judgement);
  const form = mergeCriteria(text, rules, judgement);
  const criteria = judgement ? [factsCriterion(claims), ...form] : form;
  const decision = decide(weightedScore(criteria), confidenceOf(text, rules, judgement, claims), claims, flags, Boolean(judgement), injected);

  const uncertainties = judgement?.uncertainties.length ? [...judgement.uncertainties] : defaultUncertainties(text, Boolean(judgement));
  uncertainties.unshift(...decision.notes);
  if (injected) uncertainties.unshift('Le texte contient des instructions adressées au détecteur : elles ont été ignorées, et le score est plafonné.');
  return {
    score: decision.score,
    band: decision.band,
    confidence: decision.confidence,
    criteria: criteria.map((c) => ({ ...c, explanation: fr(c.explanation) })),
    ...(judgement ? { claims: claims.map((c) => ({ ...c, reason: fr(c.reason) })) } : {}),
    uncertainties: [...new Set(uncertainties)].slice(0, 4).map(fr),
    tips: (judgement?.tips.length ? judgement.tips : defaultTips(criteria)).map(fr),
    method: fr(judgement ? METHOD_LLM : METHOD_RULES),
    llmUsed: Boolean(judgement),
    analysedText: text,
    injection: injected,
  };
}
