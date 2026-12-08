import { chatJSON, type ChatJSON } from '@/lib/llm';
import { GuardRequestSchema } from '@/modules/guard/schema';
import { runGuardTurn } from '@/modules/guard/turn';
import { json, jsonError, tooMany } from '@/server/http';
import { clientKey, createLimiter, guardRequest, installLLMGate, sanitizeText } from '@/server/security';

/**
 * One guard turn (Deliwrapp, "To IA or not to BE"). Stateless: the client sends the whole conversation.
 * Order: rate limit (cheap) → JSON + same-origin + size → schema on sanitised text → turn, LLM under a deadline.
 * Any failure past validation falls back to the rules-only turn: never a 500 because of the model.
 */

export const maxDuration = 30;
/** The LLM's share of `maxDuration`, every attempt included. */
const LLM_DEADLINE_MS = 22_000;
const MAX_BYTES = 64 * 1024;
const TURN_TEXT_MAX = 1500;

installLLMGate();
const limiter = createLimiter({ name: 'guard', limit: 40, windowMs: 60_000 });

/** NFKC, invisible characters out, whitespace collapsed, on every turn's text before validation. */
function sanitizeHistory(body: unknown): unknown {
  if (!body || typeof body !== 'object') return body;
  const history = (body as { history?: unknown }).history;
  if (!Array.isArray(history)) return body;
  return {
    ...body,
    history: history.map((t) =>
      t && typeof t === 'object' && typeof (t as { text?: unknown }).text === 'string'
        ? { ...t, text: sanitizeText((t as { text: string }).text, { maxLength: TURN_TEXT_MAX }) }
        : t,
    ),
  };
}

export async function POST(request: Request) {
  const limit = await limiter.check(clientKey(request));
  if (!limit.ok) return tooMany(limit.retryAfterS, 'Trop de questions d’un coup. Le Gardien reprend son souffle.');

  const guarded = await guardRequest(request, { maxBytes: MAX_BYTES });
  if (!guarded.ok) return guarded.response;

  const parsed = GuardRequestSchema.safeParse(sanitizeHistory(guarded.body));
  if (!parsed.success) return jsonError('invalid');

  const deadlineAt = Date.now() + LLM_DEADLINE_MS;
  const chat: ChatJSON | null = process.env.GROQ_API_KEY ? (o) => chatJSON({ ...o, task: o.task ?? 'guard', deadlineAt }) : null;
  try {
    return json(await runGuardTurn(parsed.data, chat));
  } catch {
    try {
      return json(await runGuardTurn(parsed.data, null));
    } catch {
      return jsonError('internal');
    }
  }
}
