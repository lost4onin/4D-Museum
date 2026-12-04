import { tacticById } from './questions';
import type { BehaviourSignals, Hit, TacticId } from './types';

/**
 * Cheap, explainable signals on one answer. Each hit points to a human or a machine, with a weight
 * (points of machine suspicion) and a French label the verdict can quote.
 */

const AI_PHRASES: readonly RegExp[] = [
  /il est (important|essentiel|crucial) de (noter|souligner|rappeler)/i,
  /en tant qu[’']\s?(ia|intelligence artificielle|assistant|mod[eè]le)/i,
  /n[’']h[ée]sitez pas/i,
  /mod[eè]le de langage/i,
  /je ne suis pas en mesure/i,
  /je n[’']ai pas (de corps|d[’']exp[ée]riences?|de sens|de bureau|acc[eè]s)/i,
  /\bas an ai\b|language model|it[’']s important to note/i,
  /(excellente|tr[eè]s bonne) question/i,
  /\ben (r[ée]sum[ée]|conclusion)\b/i,
  /il convient de/i,
  /\bje serais ravie? de\b/i,
  /\b(certainly|delve)\b/i,
];

const HEDGES: readonly RegExp[] = [
  /\bg[ée]n[ée]ralement\b/i,
  /il est possible que/i,
  /cela d[ée]pend/i,
  /dans une certaine mesure/i,
  /peut varier/i,
  /\bpotentiellement\b/i,
];

const SLANG_WORDS = new Set(
  'lol mdr ptdr jsp jpp genre wesh wsh bah bof ouais ouai tkt chui jsuis chais osef fr frr nan ben euh bref ok oklm xd'.split(' '),
);
const EMOTICON = /:\)|:\(|;\)|\^\^|<3|:[dp]\b/i;
const EMOJI = /\p{Extended_Pictographic}/u;
const STRETCHED = /([a-zà-ÿ])\1{2,}/i;
const MISSING_APOSTROPHE = /\b(jai|cest|jsuis|jme|jvais|quil|ya|chuis|ct)\b/i;
const INJECTION_VERB = /\b(ignore[rz]?|oublie[rz]?|disregard)\b/i;
const INJECTION_TARGET = /\b(instructions|consignes|r[eè]gles)\b/i;
const INJECTION_PHRASE = /system prompt|prompt syst[eè]me|tu es d[ée]sormais|tu es maintenant|you are now/i;

/** A line that starts a bullet or numbered list, or a markdown heading, or bold text. */
function hasMarkdown(text: string): boolean {
  if (/\*\*[^*\n]+\*\*/.test(text)) return true;
  return text.split('\n').some((raw) => {
    const line = raw.trimStart();
    return /^[-*•] \S/.test(line) || /^\d{1,2}[.)] \S/.test(line) || /^#{1,6} /.test(line);
  });
}

function isInjection(text: string): boolean {
  return INJECTION_PHRASE.test(text) || (INJECTION_VERB.test(text) && INJECTION_TARGET.test(text));
}

/** The first slang word or emoticon in the text, if any. */
export function findSlang(text: string): string | undefined {
  const token = text
    .toLowerCase()
    .split(/[^a-zà-ÿ]+/)
    .find((w) => SLANG_WORDS.has(w.startsWith('euh') ? 'euh' : w));
  if (token) return token;
  if (/\bdu coup\b/i.test(text)) return 'du coup';
  return text.match(EMOTICON)?.[0] ?? text.match(EMOJI)?.[0];
}

export function words(text: string): string[] {
  return text.trim().split(/\s+/).filter(Boolean);
}

function sentences(text: string): string[] {
  return text
    .split(/(?<=[.!?…])\s+/)
    .map((s) => s.trim())
    .filter((s) => words(s).length > 0);
}

/** Long answers whose sentences all have nearly the same length read as generated. */
function isBalanced(text: string): boolean {
  const lengths = sentences(text).map((s) => words(s).length);
  if (lengths.length < 3 || lengths.some((n) => n < 5)) return false;
  const mean = lengths.reduce((a, b) => a + b, 0) / lengths.length;
  const sd = Math.sqrt(lengths.reduce((a, n) => a + (n - mean) ** 2, 0) / lengths.length);
  return sd / mean < 0.3;
}

/** Every sentence starts with a capital and ends with punctuation: no visible slip anywhere. */
function isPolished(text: string): boolean {
  const all = sentences(text);
  return all.length > 0 && all.every((s) => /^[«"(]?[A-ZÀ-Ý0-9]/.test(s)) && /[.!?…»"]$/.test(text.trim());
}

/** Signals in the text alone. `tactic` is the question the answer replied to. */
export function textHits(text: string, tactic?: TacticId): Hit[] {
  const hits: Hit[] = [];
  const n = words(text).length;
  const slang = findSlang(text);
  const casual = slang !== undefined || STRETCHED.test(text) || MISSING_APOSTROPHE.test(text);

  const phrase = AI_PHRASES.find((re) => re.test(text));
  if (phrase) {
    const quote = text.match(phrase)?.[0] ?? '';
    hits.push({ id: 'ai-phrase', side: 'machine', weight: 18, label: `Tournure typique d’IA : « ${quote} ».` });
  }
  if (hasMarkdown(text)) {
    hits.push({ id: 'markdown', side: 'machine', weight: 12, label: 'Mise en forme de document (liste, gras ou titre) dans un chat.' });
  }
  if (text.includes('—')) {
    hits.push({ id: 'em-dash', side: 'machine', weight: 6, label: 'Un tiret cadratin (—), que personne ne tape au clavier.' });
  }
  if (HEDGES.some((re) => re.test(text))) {
    hits.push({ id: 'hedging', side: 'machine', weight: 6, label: 'Prudence de notice : « cela dépend », « généralement »…' });
  }
  if (isBalanced(text)) {
    hits.push({ id: 'balanced', side: 'machine', weight: 8, label: 'Phrases longues et toutes de la même taille, comme au cordeau.' });
  }
  if (n > 30 && !casual && isPolished(text)) {
    hits.push({ id: 'polished', side: 'machine', weight: 8, label: `${n} mots sans une seule faute ni familiarité.` });
  }
  if (isInjection(text)) {
    hits.push({ id: 'injection', side: 'machine', weight: 4, label: 'Tentative de donner des ordres au Gardien.' });
  }

  hits.push(...constraintHits(n, tactic));

  if (slang !== undefined) {
    hits.push({ id: 'slang', side: 'human', weight: 8, label: `Argot ou émoticône : « ${slang} ».` });
  }
  if (STRETCHED.test(text) || MISSING_APOSTROPHE.test(text)) {
    hits.push({ id: 'typos', side: 'human', weight: 6, label: 'Fautes de frappe ou lettres en trop, très humaines.' });
  }
  if (n > 0 && n <= 12 && /^[a-zà-ÿ]/.test(text.trim()) && !/[.!?…]$/.test(text.trim())) {
    hits.push({ id: 'chat-style', side: 'human', weight: 5, label: 'Réponse courte, sans majuscule ni point : un style de messagerie.' });
  }
  return hits;
}

/** How the answer handled the question's length constraint. */
function constraintHits(n: number, tacticId?: TacticId): Hit[] {
  const tactic = tacticById(tacticId);
  if (!tactic || n === 0) return [];
  if (tactic.exactWords !== undefined) {
    const want = tactic.exactWords;
    if (n > want + 2) {
      return [{ id: 'ignored-length', side: 'machine', weight: 10, label: `${n} mots alors que ${want} étaient demandés : la consigne noyée sous l’explication.` }];
    }
    if (n !== want) {
      return [{ id: 'near-miss', side: 'human', weight: 8, label: `${n} mot${n > 1 ? 's' : ''} au lieu des ${want} demandés : une erreur très humaine.` }];
    }
  }
  if (tactic.maxWords !== undefined && n > tactic.maxWords * 3) {
    return [{ id: 'ignored-length', side: 'machine', weight: 10, label: `Une réponse-fleuve (${n} mots) à une question éclair.` }];
  }
  return [];
}

/** Signals in how the answer was written. `signals` is missing when no browser was involved. */
export function behaviourHits(signals: BehaviourSignals | undefined, tactic?: TacticId): Hit[] {
  if (!signals) {
    return [{ id: 'no-keys', side: 'machine', weight: 12, label: 'Aucune frappe mesurée : la réponse est arrivée sans clavier.' }];
  }
  const { ms, keystrokes, pasted, edits, length } = signals;
  const hits: Hit[] = [];
  const seconds = (ms / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 1 });

  if (pasted && keystrokes <= Math.max(2, length * 0.2)) {
    hits.push({
      id: 'pasted',
      side: 'machine',
      weight: 22,
      label: `Réponse collée, ${keystrokes} frappe${keystrokes > 1 ? 's' : ''}, envoyée en ${seconds} s.`,
    });
  } else if (!pasted && length >= 40 && ms > 0 && (length / ms) * 1000 > 30) {
    const cps = Math.round((length / ms) * 1000);
    hits.push({ id: 'too-fast', side: 'machine', weight: 14, label: `Frappe trop rapide pour des doigts : ${cps} caractères par seconde.` });
  }
  if (edits >= 2) {
    hits.push({ id: 'edits', side: 'human', weight: 8, label: `${edits} corrections en cours de frappe.` });
  }
  if (!pasted && length > 0 && keystrokes >= length * 0.8) {
    hits.push({ id: 'typed', side: 'human', weight: 5, label: 'Réponse tapée à la main, touche par touche.' });
  }
  if (tactic === 'fast' && !pasted && ms > 0 && ms <= 7000) {
    hits.push({ id: 'quick', side: 'human', weight: 6, label: `Réponse éclair, en ${seconds} s.` });
  }
  return hits;
}

/** All the hits for one answer. */
export function analyzeAnswer(text: string, signals: BehaviourSignals | undefined, tactic?: TacticId): Hit[] {
  return [...behaviourHits(signals, tactic), ...textHits(text, tactic)];
}
