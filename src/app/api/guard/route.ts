import { chatJSON, type ChatJSON, type LLMMeta } from '@/lib/llm';
import { answerGame, peekToken, startGame, type TurnRecord } from '@/modules/guard/game';
import { AnswerRequestSchema, StartRequestSchema } from '@/modules/guard/schema';
import { issuePassToken } from '@/server/guestbook/tokens';
import { json, jsonError, tooMany } from '@/server/http';
import { clientKey, createLimiter, guardRequest, installLLMGate } from '@/server/security';
import { readPrivacy, recordGuardTurn, type RequestPrivacy } from '@/server/telemetry';

/**
 * The guard (Deliwrapp, "To IA or not to BE"), server-authoritative and stateless: `{start:true}` opens a game with a
 * signed first question; each answer sends back the last token, the transcript it covers and only the new answer.
 * Order: rate limit (cheap) → JSON + same-origin + size → schema → token, transcript, measurements → turn, LLM under
 * a deadline. Any failure past validation falls back to the rules-only turn: never a 500 because of the model.
 */

export const maxDuration = 30;
/** The LLM's share of `maxDuration`, every attempt included. */
const LLM_DEADLINE_MS = 22_000;
const MAX_BYTES = 64 * 1024;

installLLMGate();
const limiter = createLimiter({ name: 'guard', limit: 40, windowMs: 60_000 });
/** Each question can be answered (or retried) a few times at most: no shopping for the best answer. */
const perQuestion = createLimiter({ name: 'guard-question', limit: 3, windowMs: 30 * 60_000 });

function record(privacy: RequestPrivacy, r: TurnRecord, model: string | null, latencyMs: number) {
  const { result } = r;
  recordGuardTurn(privacy, {
    gameId: r.gameId,
    n: r.n,
    answer: r.answer,
    signals: {
      ...(r.signals ?? {}),
      measured: Boolean(r.signals),
      serverMs: r.serverMs,
      forged: r.forged,
      hits: result.hits.map((h) => h.id),
      mode: result.mode,
    },
    scores: { signal: result.scores.signal, llm: result.scores.llm, total: result.scores.total },
    verdict: result.verdict?.kind ?? null,
    confidence: result.verdict?.confidence ?? null,
    model,
    latencyMs,
  });
}

/** A new game. Without a key the very first reply already says so: no AI is announced that is not there. */
function opening() {
  const start = startGame();
  return process.env.GROQ_API_KEY ? start : { ...start, mode: 'fallback' as const };
}

/** One turn with the judge; if anything throws, the same turn without it (rules only). */
async function playWithFallback(data: Parameters<typeof answerGame>[0], chat: ChatJSON | null) {
  try {
    return await answerGame(data, { chat });
  } catch {
    return answerGame(data, { chat: null }).catch(() => null);
  }
}

/** The signed pass of a finished game, which the guestbook checks to stamp the verdict. */
function passFor(response: { done?: boolean; verdict?: { kind: Parameters<typeof issuePassToken>[0]["kind"]; confidence: number } }, gameId: string) {
  return response.done && response.verdict
    ? issuePassToken({ gameId, kind: response.verdict.kind, confidence: response.verdict.confidence })
    : undefined;
}

export async function POST(request: Request) {
  const limit = await limiter.check(clientKey(request));
  if (!limit.ok) return tooMany(limit.retryAfterS, 'Trop de questions d’un coup. Le Gardien reprend son souffle.');

  const guarded = await guardRequest(request, { maxBytes: MAX_BYTES });
  if (!guarded.ok) return guarded.response;

  if (StartRequestSchema.safeParse(guarded.body).success) return json(opening());

  const parsed = AnswerRequestSchema.safeParse(guarded.body);
  if (!parsed.success) return jsonError('invalid');

  const peek = peekToken(parsed.data.token);
  if (peek) {
    const tries = await perQuestion.check(`${peek.gameId}:${peek.n}`);
    if (!tries.ok) return jsonError('invalid', 'Vous avez déjà répondu à cette question. Recommencez l’interrogatoire.', {}, { restart: true });
  }

  const started = Date.now();
  let model: string | null = null;
  const onMeta = (meta: LLMMeta) => {
    model = meta.model ?? model;
  };
  const deadlineAt = started + LLM_DEADLINE_MS;
  const chat: ChatJSON | null = process.env.GROQ_API_KEY
    ? (o) => chatJSON({ ...o, task: o.task ?? 'guard', deadlineAt, onMeta })
    : null;

  const outcome = await playWithFallback(parsed.data, chat);
  if (!outcome) return jsonError('internal');
  if (!outcome.ok) return jsonError('invalid', outcome.message, {}, outcome.reason === 'empty' ? {} : { restart: true });

  record(readPrivacy(request), outcome.record, model, Date.now() - started);
  const { response } = outcome;
  const passToken = passFor(response, outcome.record.gameId);
  return json(passToken ? { ...response, passToken } : response);
}
