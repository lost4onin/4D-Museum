import { z } from 'zod';
import { findDemo } from '@/content/truthDemos';
import { chatJSONWithMeta, type ChatJSON } from '@/lib/llm';
import { analyzeText, MAX_TEXT_LENGTH, summarizeResult, type AnalysisResult } from '@/modules/truth-lens';
import { json, jsonError, tooMany } from '@/server/http';
import { flagHidden, prepareDetectorText } from '@/server/detectorInput';
import { clientKey, createLimiter, guardRequest, installLLMGate } from '@/server/security';
import { readPrivacy, recordDetectorRun } from '@/server/telemetry';

/**
 * POST /api/truth/analyze { text, example? } → AnalysisResult (with `analysedText`). Rules always; the LLM when the
 * key is set, the budget allows it and it answers. The text is sanitised first (NFKC, invisible characters out,
 * whitespace collapsed); offsets in the result refer to `analysedText`, which the client displays.
 * The site's examples go through the same engine; their LLM result is kept for the life of the instance.
 * Every analysis is recorded after the response (text scrubbed, or dropped when the visitor objected).
 */

export const maxDuration = 30;
const LLM_DEADLINE_MS = 24_000;
const MAX_BYTES = 48 * 1024;
const LENGTH_ERROR = `Collez un texte de 1 à ${MAX_TEXT_LENGTH} caractères.`;

installLLMGate();
const limiter = createLimiter({ name: 'detector', limit: 20, windowMs: 60_000 });

/** Raw text may carry invisible padding; the limit applies to what is left after sanitising. */
const BodySchema = z.object({ text: z.string().max(MAX_TEXT_LENGTH * 2), example: z.string().max(40).optional() });

export async function POST(request: Request) {
  const limit = await limiter.check(clientKey(request));
  if (!limit.ok) return tooMany(limit.retryAfterS, 'Trop d’analyses d’un coup. Le détecteur reprend son souffle.');

  const guarded = await guardRequest(request, { maxBytes: MAX_BYTES });
  if (!guarded.ok) return guarded.response;

  const parsed = BodySchema.safeParse(guarded.body);
  if (!parsed.success) return jsonError('invalid', LENGTH_ERROR);
  const prepared = prepareDetectorText(parsed.data.text);
  if (!prepared.ok) return jsonError('invalid', LENGTH_ERROR);
  const { text, hidden } = prepared;
  const demo = findDemo(parsed.data.example, text);

  const privacy = readPrivacy(request);
  const started = Date.now();
  const deadlineAt = started + LLM_DEADLINE_MS;
  let model: string | null = null;
  const chat: ChatJSON | null = process.env.GROQ_API_KEY
    ? async (o) => {
        const { data, meta } = await chatJSONWithMeta({ ...o, task: o.task ?? 'detector', deadlineAt });
        model = meta.model;
        return data;
      }
    : null;

  let result: AnalysisResult;
  try {
    result = await analyzeText(text, chat, { pin: Boolean(demo) });
  } catch {
    try {
      result = await analyzeText(text, null);
    } catch {
      return jsonError('internal');
    }
  }
  result = flagHidden(result, hidden);
  recordDetectorRun(privacy, {
    source: 'web',
    text,
    score: result.score,
    band: result.band,
    confidence: result.confidence,
    llmUsed: result.llmUsed,
    summary: summarizeResult(result, demo?.id ?? null),
    model,
    latencyMs: Date.now() - started,
  });
  return json({ ...result, analysedText: text });
}
