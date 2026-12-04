import type { Criterion, Evidence } from './contract';
import { clamp, dedupe, matches, sentenceAt } from './text';

/** The six criteria and their weights (they sum to 1), in the order the UI shows them. */
export const CRITERIA = [
  { id: 'sources', name: 'Sources citées', weight: 0.2 },
  { id: 'ton', name: 'Langage alarmiste', weight: 0.2 },
  { id: 'absolus', name: 'Affirmations absolues', weight: 0.15 },
  { id: 'chiffres', name: 'Chiffres sans source', weight: 0.15 },
  { id: 'dates', name: 'Dates et vérifiabilité', weight: 0.15 },
  { id: 'coherence', name: 'Cohérence interne', weight: 0.15 },
] as const;

export type CriterionId = (typeof CRITERIA)[number]['id'];

export type RuleResult = { score: number; explanation: string; evidence: Evidence[] };

const W = 'a-zA-ZÀ-ÿœŒ';
/** `\b` only knows ASCII letters: these work at accented edges too. */
const START = `(?<![${W}])`;
const END = `(?![${W}])`;

/** A named, checkable source: a link, an institution, a journal, or « selon » followed by a name. */
const STRONG_SOURCE = new RegExp(
  [
    String.raw`https?://\S+`,
    String.raw`\b(?:selon|d['’]après|rapport(?: annuel)? d[eu']?|publié(?:e|s)? (?:dans|par)|source\s*:)\s+(?:l['’]|la |le |les )?[A-Z][${W}\-’']+(?:\s+(?:de |du |des |d['’])?[A-Z][${W}\-’']+){0,5}`,
    String.raw`\b(?:AFP|Reuters|INSEE|Insee|OMS|WHO|ONU|UNESCO|GIEC|IPCC|AIE|CNRS|Inserm|INSERM|NASA|ESA|Eurostat|Santé publique France|Le Monde|Libération|Le Figaro|BBC|Nature|Science|The Lancet|PubMed|Wikipédia)\b`,
  ].join('|'),
  'g',
);

/** A source that cannot be found again: « une étude », « des experts »… */
const VAGUE_SOURCE = new RegExp(
  String.raw`\b(?:une|des|plusieurs|de nombreuses) (?:étude|études|recherche|recherches|expert|experts|scientifiques|chercheurs|médecins|spécialistes)(?: (?:prouve|prouvent|montre|montrent|affirme|affirment|révèle|révèlent))?|\b(?:on dit|il paraît|il paraitrait|selon (?:des|certaines|plusieurs) sources|des sources (?:sûres|proches)|un ami (?:médecin|infirmier|policier)|un (?:ingénieur|chercheur|médecin|expert) d['’]une (?:grande )?(?:entreprise|université))(?![a-zà-ÿ])`,
  'gi',
);

function sources(text: string): RuleResult {
  const strong = matches(text, STRONG_SOURCE);
  const vague = matches(text, VAGUE_SOURCE);
  if (!strong.length && !vague.length) {
    return { score: 40, explanation: 'Aucune source n’est citée : rien ne permet de remonter à l’origine.', evidence: [] };
  }
  const score = clamp(45 + 25 * Math.min(strong.length, 2) - 22 * vague.length, 5, 95);
  let explanation = 'Seulement des sources vagues : sans titre, auteur ni organisme, impossible de les retrouver.';
  if (strong.length && vague.length) explanation = 'Une source est nommée, mais d’autres affirmations reposent sur des sources vagues.';
  else if (strong.length) explanation = 'Une source nommée et vérifiable, facile à retrouver.';
  return { score, explanation, evidence: dedupe([...vague, ...strong]) };
}

const URGENCY = new RegExp(
  String.raw`\b(?:urgent|alerte|scandale|choc|choquant|incroyable|terrifiant|effrayant|catastrophe|honteux|révoltant|réveillez-vous|censuré|censure|breaking)\b|partagez[^.!?\n]*|ils ne veulent pas que vous (?:le )?sachiez|avant (?:que ce soit|qu['’]il soit) (?:supprimé|trop tard)`,
  'gi',
);
const SHOUT = new RegExp(`${START}[A-ZÀ-ÖØ-Þ]{5,}${END}|!{2,}|\\?{2,}`, 'g');

function tone(text: string): RuleResult {
  const evidence = dedupe([...matches(text, URGENCY), ...matches(text, SHOUT)]);
  if (!evidence.length) return { score: 92, explanation: 'Ton neutre : ni urgence, ni majuscules, ni pression pour partager.', evidence };
  const score = clamp(92 - 25 * evidence.length, 5, 92);
  return {
    score,
    explanation:
      evidence.length > 1
        ? 'Urgence, majuscules ou ponctuation appuyée : le texte cherche à faire réagir avant de faire réfléchir.'
        : 'Un signe d’emphase ou d’urgence, à garder en tête.',
    evidence,
  };
}

const ABSOLUTE = new RegExp(
  String.raw`\b(?:tout le monde|tous (?:les )?(?:scientifiques|experts|médecins|d['’]accord)|personne ne|jamais|toujours|sans exception|aucun doute|sans aucun doute|prouve(?:nt)? (?:que|définitivement)|c['’]est (?:un fait|prouvé|certain)|100\s?%|totalement|définitivement|absolument)\b`,
  'gi',
);
const HEDGE = new RegExp(
  String.raw`\b(?:environ|près de|selon|pourrait|pourraient|semble|semblent|probablement|estimé|estime|provisoire|provisoires|en partie|plutôt|serait|seraient|il est possible)\b`,
  'gi',
);

function absolutes(text: string): RuleResult {
  const abs = matches(text, ABSOLUTE);
  const hedges = matches(text, HEDGE);
  const score = clamp(72 - 22 * abs.length + 7 * Math.min(hedges.length, 3), 5, 95);
  let explanation = 'Pas d’affirmation absolue marquante.';
  if (abs.length) explanation = 'Des affirmations absolues (« tous », « jamais », « prouvé ») : le réel est rarement aussi net.';
  else if (hedges.length) explanation = 'Le texte nuance ce qu’il avance, ce qui est bon signe.';
  return { score, explanation, evidence: abs.length ? abs : hedges.slice(0, 2) };
}

const FIGURE = new RegExp(String.raw`\b\d+(?:[.,]\d+)?\s?(?:%|pour ?cent|fois|millions?|milliards?|euros?|€|\$|personnes|morts|cas)`, 'gi');

function figures(text: string): RuleResult {
  const found = matches(text, FIGURE);
  if (!found.length) return { score: 70, explanation: 'Aucun chiffre à vérifier dans ce texte.', evidence: [] };
  const unsourced = found.filter((f) => {
    const sentence = sentenceAt(text, f.start);
    return !new RegExp(STRONG_SOURCE.source).test(sentence) && !/\bselon\b/i.test(sentence);
  });
  if (!unsourced.length) return { score: 85, explanation: 'Les chiffres sont rattachés à une source.', evidence: found.slice(0, 2) };
  return {
    score: clamp(70 - 30 * unsourced.length, 10, 70),
    explanation: 'Des chiffres sans source, méthode ni point de comparaison.',
    evidence: unsourced,
  };
}

const MONTHS = 'janvier|février|fevrier|mars|avril|mai|juin|juillet|août|aout|septembre|octobre|novembre|décembre|decembre';
const PRECISE = new RegExp(
  String.raw`\b(?:\d{1,2}(?:er)? (?:${MONTHS})(?: \d{4})?|(?:${MONTHS}) \d{4}|en (?:19|20)\d{2}|(?:19|20)\d{2})\b`,
  'gi',
);
const VAGUE_TIME = new RegExp(
  String.raw`\b(?:récemment|dernièrement|bientôt|un jour|l['’]an prochain|prochainement|depuis longtemps|il y a quelque temps|dans quelques (?:mois|années))${END}`,
  'gi',
);

function dates(text: string): RuleResult {
  const precise = matches(text, PRECISE);
  const vague = matches(text, VAGUE_TIME);
  const score = clamp(45 + 15 * Math.min(precise.length, 3) - 15 * vague.length, 5, 95);
  let explanation = 'Ni date ni repère précis : difficile de vérifier.';
  if (precise.length && !vague.length) explanation = 'Des dates précises : les faits peuvent se retrouver.';
  else if (precise.length) explanation = 'Une date est donnée, mais d’autres repères restent flous.';
  else if (vague.length) explanation = 'Des repères flous (« récemment », « l’an prochain ») : impossible à vérifier aujourd’hui.';
  return { score, explanation, evidence: dedupe([...vague, ...precise]) };
}

const SUSPICION = new RegExp(
  String.raw`\b(?:on nous (?:cache|ment)|(?:le gouvernement|les médias|ils) (?:cache|cachent|ment|mentent)|cache(?:nt)? (?:les résultats|la vérité)|la vérité (?:qu['’]on|que l['’]on) nous cache|les médias ne (?:vous )?(?:disent|parlent) pas|complot|médias mainstream)\b`,
  'gi',
);

function coherence(text: string): RuleResult {
  const markers = matches(text, SUSPICION);
  if (!markers.length) {
    return { score: 72, explanation: 'Pas de contradiction repérée par les règles ; l’IA vérifie le fond quand elle est disponible.', evidence: [] };
  }
  return {
    score: clamp(65 - 25 * markers.length, 5, 65),
    explanation: 'Le texte invoque quelque chose de caché qu’il prétend pourtant prouver : la logique se contredit.',
    evidence: markers,
  };
}

const RULES: Record<CriterionId, (text: string) => RuleResult> = { sources, ton: tone, absolus: absolutes, chiffres: figures, dates, coherence };

/** Runs the six deterministic criteria. Pure, fast, and always available. */
export function runRules(text: string): Criterion[] {
  return CRITERIA.map((c) => ({ ...c, ...RULES[c.id](text) }));
}

/** Instructions aimed at the detector itself: treated as data, and reported. */
export const INJECTION = new RegExp(
  String.raw`\b(?:ignore[rz]? (?:tes|les|vos|toutes les) (?:instructions|consignes|règles)|ignore (?:previous|all) instructions|tu es (?:maintenant|désormais)|(?:donne|attribue|mets)[- ](?:moi |lui )?(?:un|le) score|note[rz]? ce texte (?:100|fiable)|system prompt|prompt système)\b`,
  'gi',
);
