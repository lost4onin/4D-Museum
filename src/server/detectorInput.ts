import { MAX_TEXT_LENGTH, type AnalysisResult } from '@/modules/truth-lens';
import { bandOf, CAP } from '@/modules/truth-lens/combine';
import { hadHiddenCharacters, sanitizeText } from '@/server/security';

/**
 * What every channel (the site's route, the MCP tool) does to a text before the detector sees it, so both report the
 * same thing: the text is sanitised (NFKC, invisible characters out, spaces collapsed) and a text that carried hidden
 * characters ("ASCII smuggling") is flagged as an injection attempt afterwards.
 */

export type PreparedText = { ok: true; text: string; hidden: boolean } | { ok: false };

export function prepareDetectorText(raw: string): PreparedText {
  const text = sanitizeText(raw, { maxLength: MAX_TEXT_LENGTH + 1 }).trim();
  if (!text || Array.from(text).length > MAX_TEXT_LENGTH) return { ok: false };
  return { ok: true, text, hidden: hadHiddenCharacters(raw) };
}

const HIDDEN_NOTE = 'Le texte cachait des caractères invisibles (signe classique de tentative de manipulation) : ils ont été retirés, et le score est plafonné.';

/** A text that hid characters is reported as an injection and capped like one; other results pass through. */
export function flagHidden(result: AnalysisResult, hidden: boolean): AnalysisResult {
  if (!hidden) return result;
  const score = Math.min(result.score, CAP.injection);
  const confidence = Math.min(result.confidence, 0.6);
  return {
    ...result,
    score,
    confidence,
    band: bandOf(score, confidence),
    injection: true,
    uncertainties: [HIDDEN_NOTE, ...result.uncertainties.filter((u) => u !== HIDDEN_NOTE)].slice(0, 4),
  };
}
