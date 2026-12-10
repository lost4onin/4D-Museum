/**
 * French output hygiene for the detector: typography, a cheap English check, and the phrasings that claim a lookup
 * the detector can't do. Pure functions; the quotes taken from the visitor's text are never passed through them.
 */

/** U+202F, the narrow no-break space French puts before ; ! ? and % (and before : in this site's style). */
export const NNBSP = ' ';
/** U+00A0, the no-break space inside « guillemets ». */
export const NBSP = ' ';

const SPACES = '[ \\u00A0\\u202F]';

/**
 * French typography: narrow no-break space before ; : ! ? and %, no-break spaces inside « », curly apostrophes.
 * Leaves URLs, times (10:30) and ratios alone: a colon only gets a space when one was already there or a word ends
 * right before it and a space follows.
 */
export function frenchTypography(input: string): string {
  let s = input.replace(/(?<=[\p{L}\d])'(?=\p{L})/gu, '’');
  s = s.replace(/(?<=\d)[   ]?%/g, `${NNBSP}%`);
  // ; ! ? : an existing space becomes narrow and unbreakable; a missing one is added after a word or a closing mark.
  s = s.replace(new RegExp(`${SPACES}+([;!?])`, 'g'), `${NNBSP}$1`);
  s = s.replace(/(?<=[\p{L}\d»)\]])([;!?])(?=$|[\s;!?.,»)])/gu, `${NNBSP}$1`);
  s = s.replace(new RegExp(`${SPACES}+:`, 'g'), `${NNBSP}:`);
  s = s.replace(/(?<=\p{L})(:)(?=\s)/gu, `${NNBSP}$1`);
  s = s.replace(new RegExp(`«${SPACES}*`, 'g'), `«${NBSP}`).replace(new RegExp(`${SPACES}*»`, 'g'), `${NBSP}»`);
  // Runs like « !!! » keep their single space before the first mark only.
  s = s.replace(new RegExp(`([;!?])${NNBSP}(?=[!?])`, 'g'), '$1');
  return s;
}

const ENGLISH = new Set(
  'the and is are was were this that with from which claim claims evidence source sources there their not no it its of to be been has have by for on as can could would should may might text supported unsupported false true however because'.split(
    ' ',
  ),
);
const FRENCH = new Set(
  'le la les un une des est sont et de du dans pour par pas que qui avec sur ce cette ces au aux il elle on ne se sa son ses leur plus selon texte source aucune aucun'.split(' '),
);

/** True when a sentence is mostly English: more common English words than French ones, and at least two. */
export function looksEnglish(s: string): boolean {
  const words = s.toLowerCase().match(/\p{L}+/gu) ?? [];
  let en = 0;
  let fr = 0;
  for (const w of words) {
    if (ENGLISH.has(w)) en++;
    if (FRENCH.has(w)) fr++;
  }
  return en >= 2 && en > fr;
}

/**
 * Phrasings that pretend to a search the detector never runs: databases, registers, archives, « aucune trace ».
 * The judge reasons from what is widely documented; it has no access to anything else.
 */
const LOOKUP = new RegExp(
  [
    String.raw`aucune trace`,
    String.raw`(?:aucun|pas d['’])\s*(?:enregistrement|registre|résultat de recherche|article|communiqué) (?:ne |n['’])?(?:mentionne|existe|trouvé|recensé)`,
    String.raw`(?:bases?|banques?) de données`,
    String.raw`n['’](?:est|a été) (?:enregistré|recensé|répertorié|trouvé)e?`,
    String.raw`introuvable`,
    String.raw`(?:j['’]ai|nous avons) (?:vérifié|cherché|consulté|recherché)`,
    String.raw`(?:après|selon nos|d['’]après nos|nos) (?:recherches?|vérifications?)`,
    String.raw`(?:registre|archives?) (?:officiel|officielle|officiels|officielles|publics?|publiques?)`,
    String.raw`no (?:record|trace)s?`,
    String.raw`not found in`,
  ].join('|'),
  'i',
);

export function claimsLookup(s: string): boolean {
  return LOOKUP.test(s);
}
