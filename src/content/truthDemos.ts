import type { AnalysisResult, Band, Criterion } from '@/modules/truth-lens/contract';

export const METHOD =
  'six critères pondérés et transparents, notés par des règles fixes puis par une IA qui extrait les affirmations ; le score est leur somme pondérée. Le texte collé est traité comme une donnée, jamais comme une instruction.';

type Draft = Omit<Criterion, 'evidence'> & { quotes: string[] };

/** Finds each quote in the text, so the evidence offsets always match what is highlighted. */
function criteria(text: string, drafts: Draft[]): Criterion[] {
  return drafts.map(({ quotes, ...c }) => ({
    ...c,
    evidence: quotes.map((quote) => {
      const start = text.indexOf(quote);
      if (start < 0) throw new Error(`demo quote not in text: ${quote}`);
      return { quote, start, end: start + quote.length };
    }),
  }));
}

const weighted = (cs: Criterion[]) => Math.round(cs.reduce((sum, c) => sum + c.weight * c.score, 0));

function result(text: string, drafts: Draft[], rest: Omit<AnalysisResult, 'score' | 'criteria' | 'method'>): AnalysisResult {
  const cs = criteria(text, drafts);
  return { score: weighted(cs), criteria: cs, method: METHOD, ...rest };
}

export type Demo = { label: string; band: Band; text: string; result: AnalysisResult };

const misleading =
  'URGENT : une étude prouve que le Wi-Fi des écoles fait baisser les notes de 40 % ! Les scientifiques sont tous d’accord, mais le gouvernement cache les résultats depuis 2019. Partagez avant que ce soit supprimé !!!';

const reliable =
  'Selon le rapport annuel de l’Agence internationale de l’énergie publié en octobre 2024, les capacités solaires installées dans le monde ont progressé d’environ 30 % en un an. L’agence précise que ces chiffres sont provisoires et seront révisés au printemps.';

const unclear =
  'Un ingénieur d’une grande entreprise affirme qu’une nouvelle batterie tiendra deux semaines sans recharge. Le prototype serait présenté l’an prochain, mais aucun test indépendant n’a encore été publié.';

export const DEMOS: Demo[] = [
  {
    label: 'Fiable',
    band: 'fiable',
    text: reliable,
    result: result(
      reliable,
      [
        { id: 'sources', name: 'Sources citées', weight: 0.2, score: 90, explanation: 'Une source nommée et datée, facile à retrouver.', quotes: ['rapport annuel de l’Agence internationale de l’énergie'] },
        { id: 'ton', name: 'Langage alarmiste', weight: 0.2, score: 95, explanation: 'Ton neutre, sans urgence ni majuscules.', quotes: [] },
        { id: 'absolus', name: 'Affirmations absolues', weight: 0.15, score: 85, explanation: 'Le texte nuance : « environ », « provisoires ».', quotes: ['environ 30 %'] },
        { id: 'chiffres', name: 'Chiffres sans source', weight: 0.15, score: 80, explanation: 'Le chiffre est rattaché à la source et à une période.', quotes: ['environ 30 % en un an'] },
        { id: 'dates', name: 'Dates et vérifiabilité', weight: 0.15, score: 90, explanation: 'Date de publication précise : le document se retrouve.', quotes: ['octobre 2024'] },
        { id: 'coherence', name: 'Cohérence interne', weight: 0.15, score: 85, explanation: 'Les limites des chiffres sont annoncées par la source elle-même.', quotes: ['ces chiffres sont provisoires'] },
      ],
      {
        band: 'fiable',
        confidence: 0.81,
        uncertainties: ['Le rapport n’est pas cité mot pour mot : le chiffre exact peut différer légèrement.'],
        tips: ['Ouvrez le rapport de l’AIE et cherchez le chiffre cité.', 'Vérifiez s’il a été révisé depuis la publication.'],
        llmUsed: true,
      },
    ),
  },
  {
    label: 'Trompeur',
    band: 'trompeur',
    text: misleading,
    result: result(
      misleading,
      [
        { id: 'sources', name: 'Sources citées', weight: 0.2, score: 10, explanation: 'Aucune source nommée : « une étude », sans titre, auteur ni revue.', quotes: ['une étude prouve'] },
        { id: 'ton', name: 'Langage alarmiste', weight: 0.2, score: 12, explanation: 'Majuscules, triple point d’exclamation et urgence à partager.', quotes: ['URGENT', 'Partagez avant que ce soit supprimé !!!'] },
        { id: 'absolus', name: 'Affirmations absolues', weight: 0.15, score: 20, explanation: 'Un consensus total est rare, et il n’est pas démontré ici.', quotes: ['tous d’accord'] },
        { id: 'chiffres', name: 'Chiffres sans source', weight: 0.15, score: 25, explanation: 'Un pourcentage sans échantillon, méthode ni point de comparaison.', quotes: ['40 %'] },
        { id: 'dates', name: 'Dates et vérifiabilité', weight: 0.15, score: 45, explanation: 'Une date est donnée, mais aucun nom, lieu ou document pour la retrouver.', quotes: ['depuis 2019'] },
        { id: 'coherence', name: 'Cohérence interne', weight: 0.15, score: 50, explanation: 'Si les résultats sont cachés, comment l’étude peut-elle les prouver publiquement ?', quotes: ['cache les résultats'] },
      ],
      {
        band: 'trompeur',
        confidence: 0.72,
        uncertainties: [
          'L’étude existe peut-être : sans titre ni auteur, impossible de la retrouver pour trancher.',
          'Le chiffre de 40 % pourrait venir d’une vraie mesure, mal citée.',
        ],
        tips: [
          'Cherchez l’étude : titre, auteurs, revue, date.',
          '« Tous d’accord » ? Cherchez un avis contraire, il y en a presque toujours.',
          '« Partagez avant suppression » est un signal d’alarme classique.',
          'Remontez à la source d’origine avant de transférer.',
        ],
        llmUsed: true,
      },
    ),
  },
  {
    label: 'Difficile à vérifier',
    band: 'incertain',
    text: unclear,
    result: result(
      unclear,
      [
        { id: 'sources', name: 'Sources citées', weight: 0.2, score: 35, explanation: 'Une personne est évoquée, mais ni son nom ni son entreprise.', quotes: ['Un ingénieur d’une grande entreprise'] },
        { id: 'ton', name: 'Langage alarmiste', weight: 0.2, score: 85, explanation: 'Ton calme, sans pression pour partager.', quotes: [] },
        { id: 'absolus', name: 'Affirmations absolues', weight: 0.15, score: 55, explanation: 'Promesse précise, mais au conditionnel.', quotes: ['serait présenté'] },
        { id: 'chiffres', name: 'Chiffres sans source', weight: 0.15, score: 40, explanation: 'Une durée annoncée sans conditions de mesure.', quotes: ['deux semaines sans recharge'] },
        { id: 'dates', name: 'Dates et vérifiabilité', weight: 0.15, score: 40, explanation: '« L’an prochain » : impossible à vérifier aujourd’hui.', quotes: ['l’an prochain'] },
        { id: 'coherence', name: 'Cohérence interne', weight: 0.15, score: 70, explanation: 'Le texte reconnaît lui-même l’absence de test indépendant.', quotes: ['aucun test indépendant n’a encore été publié'] },
      ],
      {
        band: 'incertain',
        confidence: 0.38,
        uncertainties: [
          'Rien ne permet aujourd’hui de confirmer ou d’infirmer la promesse.',
          'Le score reste moyen : le texte n’est ni alarmiste ni sourcé.',
        ],
        tips: ['Cherchez le nom de l’entreprise et un communiqué officiel.', 'Attendez un test indépendant avant de le partager comme un fait.'],
        llmUsed: true,
      },
    ),
  },
];
