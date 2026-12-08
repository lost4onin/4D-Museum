import { z } from 'zod';
import { chatJSON, type ChatJSON } from '@/lib/llm';
import { analyzeText, MAX_TEXT_LENGTH } from '@/modules/truth-lens';
import { json, jsonError, tooMany } from '@/server/http';
import { clientKey, createLimiter, guardRequest, installLLMGate, sanitizeText } from '@/server/security';

/**
 * POST /api/truth/analyze { text } → AnalysisResult & { analysedText }. Rules always; the LLM when the key is set,
 * the budget allows it and it answers. The text is sanitised first (NFKC, invisible characters out, whitespace
 * collapsed); offsets in the result refer to `analysedText`, which the client should display.
 */

export const maxDuration = 30;
const LLM_DEADLINE_MS = 24_000;
const MAX_BYTES = 48 * 1024;
const LENGTH_ERROR = `Collez un texte de 1 à ${MAX_TEXT_LENGTH} caractères.`;

installLLMGate();
const limiter = createLimiter({ name: 'detector', limit: 20, windowMs: 60_000 });

/** Raw text may carry invisible padding; the limit applies to what is left after sanitising. */
const BodySchema = z.object({ text: z.string().max(MAX_TEXT_LENGTH * 2) });

export async function POST(request: Request) {
  const limit = await limiter.check(clientKey(request));
  if (!limit.ok) return tooMany(limit.retryAfterS, 'Trop d’analyses d’un coup. Le détecteur reprend son souffle.');

  const guarded = await guardRequest(request, { maxBytes: MAX_BYTES });
  if (!guarded.ok) return guarded.response;

  const parsed = BodySchema.safeParse(guarded.body);
  if (!parsed.success) return jsonError('invalid', LENGTH_ERROR);
  const text = sanitizeText(parsed.data.text, { maxLength: MAX_TEXT_LENGTH + 1 });
  if (!text || Array.from(text).length > MAX_TEXT_LENGTH) return jsonError('invalid', LENGTH_ERROR);

  const deadlineAt = Date.now() + LLM_DEADLINE_MS;
  const chat: ChatJSON | null = process.env.GROQ_API_KEY ? (o) => chatJSON({ ...o, task: o.task ?? 'detector', deadlineAt }) : null;
  try {
    return json({ ...(await analyzeText(text, chat)), analysedText: text });
  } catch {
    try {
      return json({ ...(await analyzeText(text, null)), analysedText: text });
    } catch {
      return jsonError('internal');
    }
  }
}
