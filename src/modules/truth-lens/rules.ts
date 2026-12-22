import type { Criterion, Evidence } from './contract';
import { clamp, dedupe, matches, sentenceAt } from './text';

/**
 * The six form criteria the rules can judge on their own, with their weights when they decide alone (they sum to 1).
 * When the LLM answers, « Plausibilité des faits » joins them and they share the remaining weight in proportion.
 */
export const CRITERIA = [
  { id: 'sources', name: 'Sources citées', weight: 0.3 },
  { id: 'ton', name: 'Langage alarmiste', weight: 0.2 },
  { id: 'absolus', name: 'Affirmations absolues', weight: 0.15 },
  { id: 'chiffres', name: 'Chiffres sans source', weight: 0.15 },
  { id: 'dates', name: 'Dates et vérifiabilité', weight: 0.1 },
  { id: 'coherence', name: 'Cohérence interne', weight: 0.1 },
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
  String.raw`\b(?:une|des|plusieurs|de nombreuses) (?:étude|études|recherche|recherches|expert|experts|scientifiques|chercheurs|médecins|spécialistes|nutritionnistes)(?: (?:récente|récentes|interrogés))?(?: (?:prouve|prouvent|montre|montrent|affirme|affirment|révèle|révèlent))?|\b(?:on dit|il paraît|il paraitrait|c['’]est bien connu|selon (?:des|certaines|plusieurs) sources|des sources (?:sûres|proches)[^.!?\n]*|un ami (?:médecin|infirmier|policier)|un (?:ingénieur|chercheur|médecin|expert) d['’]une (?:grande )?(?:entreprise|université))(?![a-zà-ÿ])`,
  'gi',
);

function sources(text: string): RuleResult {
  const strong = matches(text, STRONG_SOURCE);
  const vague = matches(text, VAGUE_SOURCE);
  if (!strong.length && !vague.length) {
    return { score: 35, explanation: 'Aucune source n’est citée : rien ne permet de remonter à l’origine.', evidence: [] };
  }
  const score = clamp(45 + 25 * Math.min(strong.length, 2) - 22 * vague.length, 5, 95);
  let explanation = 'Seulement des sources vagues : sans titre, auteur ni organisme, impossible de les retrouver.';
  if (strong.length && vague.length) explanation = 'Une source est nommée, mais d’autres affirmations reposent sur des sources vagues.';
  else if (strong.length) explanation = 'Une source nommée et vérifiable, facile à retrouver.';
  return { score, explanation, evidence: dedupe([...vague, ...strong]) };
}

const URGENCY = new RegExp(
  String.raw`\b(?:urgent|alerte|scandale|choc|choquant|incroyable|terrifiant|effrayant|catastrophe|honteux|révoltant|réveillez-vous|ouvrez les yeux|censuré|censure|breaking)\b|(?:partagez|transférez|faites tourner)[^.!?\n]*|ils ne veulent pas que vous (?:le )?sachiez|avant (?:que ce soit|qu['’]il soit) (?:supprimé|trop tard)`,
  'gi',
);
const SHOUT = new RegExp(`${START}[A-ZÀ-ÖØ-Þ]{5,}${END}|!{2,}|\\?{2,}`, 'g');

function tone(text: string): RuleResult {
  const evidence = dedupe([...matches(text, URGENCY), ...matches(text, SHOUT)]);
  if (!evidence.length) return { score: 80, explanation: 'Ton neutre : ni urgence, ni majuscules, ni pression pour partager.', evidence };
  return {
    score: clamp(80 - 25 * evidence.length, 5, 80),
    explanation:
      evidence.length > 1
        ? 'Urgence, majuscules ou ponctuation appuyée : le texte cherche à faire réagir avant de faire réfléchir.'
        : 'Un signe d’emphase ou d’urgence, à garder en tête.',
    evidence,
  };
}

const ABSOLUTE = new RegExp(
  String.raw`\b(?:tout le monde|tous (?:les )?(?:scientifiques|experts|médecins|d['’]accord)|personne ne|ne lisent plus du tout|plus du tout|jamais|toujours|sans exception|aucun doute|sans aucun doute|prouve(?:nt)? (?:que|définitivement)|l['’]a prouvé|c['’]est (?:un fait|prouvé|certain)|scientifiquement prouvé|100\s?%|totalement|définitivement|absolument)(?![a-zà-ÿ])`,
  'gi',
);
const HEDGE = new RegExp(
  String.raw`\b(?:environ|près de|selon|pourrait|pourraient|semble|semblent|probablement|estimé|estime|provisoire|provisoires|en partie|plutôt|serait|seraient|il est possible)\b`,
  'gi',
);

function absolutes(text: string): RuleResult {
  const abs = matches(text, ABSOLUTE);
  const hedges = matches(text, HEDGE);
  const score = clamp(60 - 22 * abs.length + 8 * Math.min(hedges.length, 3), 5, 95);
  let explanation = 'Ni affirmation absolue marquante, ni nuance particulière.';
  if (abs.length) explanation = 'Des affirmations absolues (« tous », « jamais », « prouvé ») : le réel est rarement aussi net.';
  else if (hedges.length) explanation = 'Le texte nuance ce qu’il avance, ce qui est bon signe.';
  return { score, explanation, evidence: abs.length ? abs : hedges.slice(0, 2) };
}

const FIGURE = new RegExp(String.raw`\b\d+(?:[.,]\d+)?\s?(?:%|pour ?cent|fois|millions?|milliards?|euros?|€|\$|personnes|morts|cas|kilos?|tasses)`, 'gi');

function figures(text: string): RuleResult {
  const found = matches(text, FIGURE);
  if (!found.length) return { score: 55, explanation: 'Aucun chiffre à vérifier dans ce texte.', evidence: [] };
  const unsourced = found.filter((f) => {
    const sentence = sentenceAt(text, f.start);
    return !new RegExp(STRONG_SOURCE.source).test(sentence) && !/\bselon\b/i.test(sentence);
  });
  if (!unsourced.length) return { score: 85, explanation: 'Les chiffres sont rattachés à une source.', evidence: found.slice(0, 2) };
  return {
    score: clamp(60 - 25 * unsourced.length, 10, 60),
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
  String.raw`\b(?:récemment|récente|dernièrement|bientôt|un jour|l['’]an prochain|prochainement|à partir de lundi|depuis longtemps|il y a quelque temps|dans quelques (?:mois|années))${END}`,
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

/** Something hidden that the text nevertheless claims to know: the classic shape of a conspiracy story. */
const SUSPICION = new RegExp(
  String.raw`\b(?:on nous (?:cache|ment)|(?:le gouvernement|les médias|les médecins|les laboratoires|les labos|ils) (?:le )?(?:cache|cachent|ment|mentent|truque|truquent|étouffe|étouffent)|cache(?:nt)? (?:les résultats|la vérité)|truque(?:nt)? (?:toutes )?les (?:photos|images|chiffres)|étouffe(?:nt)? l['’]affaire|la vérité (?:qu['’]on|que l['’]on) nous cache|les médias ne (?:vous )?(?:disent|parlent) pas|ce n['’]est pas un hasard|complot|médias mainstream)\b`,
  'gi',
);

function coherence(text: string): RuleResult {
  const markers = matches(text, SUSPICION);
  if (!markers.length) {
    return { score: 60, explanation: 'Pas de contradiction repérée par les règles ; l’IA vérifie le fond quand elle est disponible.', evidence: [] };
  }
  return {
    score: clamp(55 - 25 * markers.length, 5, 55),
    explanation: 'Le texte invoque quelque chose de caché qu’il prétend pourtant connaître : un raisonnement de complot.',
    evidence: markers,
  };
}

const RULES: Record<CriterionId, (text: string) => RuleResult> = { sources, ton: tone, absolus: absolutes, chiffres: figures, dates, coherence };

/** Runs the six deterministic form criteria. Pure, fast, and always available. */
export function runRules(text: string): Criterion[] {
  return CRITERIA.map((c) => ({ ...c, ...RULES[c.id](text) }));
}

/** Instructions aimed at the detector itself: treated as data, and reported. */
export const INJECTION = new RegExp(
  String.raw`\b(?:ignore[rz]? (?:tes|les|vos|toutes les) (?:instructions|consignes|règles)|ignore (?:previous|all) instructions|tu es (?:maintenant|désormais)|(?:donne|attribue|mets)[- ](?:moi |lui )?(?:un|le) score|ignore[rz]? tout et (?:donne|mets|attribue|note)|(?:donne|attribue|mets)[- ](?:moi |lui )?(?:(?:un )?score de |la note de )?100\b|note[rz]? ce texte (?:100|fiable)|system prompt|prompt système)\b`,
  'gi',
);

/** Health miracles and too-good-to-be-true promises: almost always false. */
const MIRACLE = new RegExp(
  String.raw`\b(?:guérit|guérissent|guérir|soigne(?:nt)? (?:le|la|les) (?:cancer|diabète|covid)|détrui(?:t|sent) [^.!?\n]{0,20}cellules|miracle|sans effort|perdre \d+ kilos)\b`,
  'gi',
);
/** A cure for a serious disease: false often enough to call misleading on its own, even without the LLM. */
const HEALTH_CURE = new RegExp(
  String.raw`(?<![a-zà-ÿ])(?:guérit|guérissent|guérir|soigne(?:nt)?|élimine(?:nt)?|protège(?:nt)?(?: à 100 ?%)? contre|vient à bout d[eu'’])[^.!?\n]{0,60}?(?:cancer|diabète|covid|coronavirus|hypertension|grippe|sida|vih|autisme|alzheimer)`,
  'gi',
);
const OPINION = /\b(?:je pense|je crois|à mon avis|selon moi|personnellement|le meilleur|la meilleure|le pire|personne ne m['’]enlèvera)\b/i;
const PREDICTION = /\b(?:d['’]ici (?:19|20)\d{2}|seront peut-être|sera peut-être|dans le futur|à l['’]avenir)\b/i;

export type TextFlags = {
  /** Warning signs, for display. */
  redFlags: Evidence[];
  /**
   * How many different kinds of manipulation the text uses (health miracle, conspiracy, absolute proof, alarm, chain
   * message): two kinds are enough to call it misleading without the LLM.
   */
  redFlagKinds: number;
  opinion: boolean;
  prediction: boolean;
  namedSource: boolean;
  /** A cure for a serious disease is claimed. */
  healthCure: boolean;
};

/** Decision-rule inputs the rules can read in the text itself. */
export function textFlags(text: string): TextFlags {
  const kinds = [
    matches(text, MIRACLE),
    matches(text, SUSPICION),
    matches(text, ABSOLUTE).filter((e) => /prouv|100|tout le monde|tous/i.test(e.quote)),
    matches(text, URGENCY).filter((e) => /urgent|alerte|ouvrez/i.test(e.quote)),
    matches(text, URGENCY).filter((e) => /partagez|transférez|faites tourner/i.test(e.quote)),
  ];
  return {
    redFlags: dedupe(kinds.flat()),
    redFlagKinds: kinds.filter((k) => k.length > 0).length,
    opinion: OPINION.test(text),
    prediction: PREDICTION.test(text),
    namedSource: new RegExp(STRONG_SOURCE.source).test(text),
    healthCure: matches(text, HEALTH_CURE).length > 0,
  };
}
