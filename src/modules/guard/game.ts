import { createHash, randomBytes } from 'node:crypto';
import type { ChatJSON } from '@/lib/llm';
import { hadHiddenCharacters, sanitizeText, sign, verify } from '@/server/security';
import { checkSignals } from './integrity';
import { MAX_ANSWERS, pickOpening, tacticById, type Rand } from './questions';
import type { AnswerRequest } from './schema';
import type { ForgeryReason } from './signals';
import { playTurn, type TurnResult } from './turn';
import type { BehaviourSignals, GuardChannel, GuardResponse, TacticId, Turn } from './types';

/**
 * The server-authoritative game, stateless (A3 CRITICAL-2). The server writes and signs every guard turn: the token
 * carries the game id, the number of answers, the tactics asked, a digest of the transcript, the time it was issued,
 * the judge's earlier readings and the answers whose measurements were refused. The browser sends back the token, the
 * transcript it was given (which must match the digest, byte for byte) and only its new answer with its measurements.
 * Forged or reordered guard turns, extra answers and answers past the cap are refused.
 */

export const TOKEN_PURPOSE = 'guard-turn/v2';
/** A question stays answerable for 30 minutes. */
export const TOKEN_TTL_S = 1800;
export const ANSWER_MAX_CHARS = 1500;

/** The signed state of a game, between two answers. */
export interface GameToken {
  /** Game id (random). */
  g: string;
  /** Answers so far. */
  n: number;
  /** Tactic of every guard turn so far (n + 1 of them). */
  q: TacticId[];
  /** Digest of the transcript so far, guard question included. */
  h: string;
  /** When the server issued the current question (epoch ms). */
  at: number;
  /** The judge's raw reading for each answer (null when it did not answer). */
  s: (number | null)[];
  /** Per answer: the reasons its measurements were refused. */
  x: ForgeryReason[][];
  /** The fallback notice was said. */
  f: boolean;
  /** Where the game is played when not in the museum's own page: `mcp` (an AI client, no browser measurements). */
  c?: GuardChannel;
}

/** One turn as the browser keeps it and sends it back. */
export interface WireTurn {
  role: 'guard' | 'visitor';
  text: string;
  signals?: BehaviourSignals;
}

const signalsKey = (s: BehaviourSignals | undefined) => (s ? [s.ms, s.keystrokes, s.pasted ? 1 : 0, s.edits, s.length] : null);

/** The transcript's digest, bound to the game id: same turns, same texts, same measurements, same order. */
export function transcriptDigest(gameId: string, history: readonly WireTurn[]): string {
  const canonical = JSON.stringify([gameId, history.map((t) => [t.role === 'guard' ? 0 : 1, t.text, signalsKey(t.signals)])]);
  return createHash('sha256').update(canonical, 'utf8').digest('base64url');
}

export interface GameDeps {
  chat: ChatJSON | null;
  now?: number;
  rand?: Rand;
  key?: Buffer;
}

/** What the route needs besides the response: telemetry facts. */
export interface TurnRecord {
  gameId: string;
  n: number;
  answer: string;
  signals: BehaviourSignals | undefined;
  forged: ForgeryReason[];
  serverMs: number;
  result: TurnResult;
}

export type AnswerOutcome =
  | { ok: true; response: GuardResponse; record: TurnRecord }
  | { ok: false; reason: 'token' | 'expired' | 'transcript' | 'finished' | 'empty'; message: string };

const MESSAGES = {
  token: 'Ce laissez-passer n’est pas l’un des miens. Recommencez l’interrogatoire.',
  expired: 'Votre question a pris la poussière. Recommencez l’interrogatoire.',
  transcript: 'Ce n’est pas la conversation que nous avons eue. Recommencez l’interrogatoire.',
  finished: 'L’interrogatoire est terminé : le verdict est rendu.',
  empty: 'Une réponse vide ne me dit rien.',
} as const;

function issue(token: GameToken, key?: Buffer): string {
  return sign(TOKEN_PURPOSE, token, { ttlS: TOKEN_TTL_S, now: token.at, key });
}

/** A new game: the server draws the opening question and signs it. */
export function startGame({ now = Date.now(), rand = Math.random, key, channel }: Omit<GameDeps, 'chat'> & { channel?: GuardChannel } = {}): GuardResponse {
  const opening = pickOpening(rand);
  const g = randomBytes(12).toString('base64url');
  const history: WireTurn[] = [{ role: 'guard', text: opening.question }];
  const token: GameToken = { g, n: 0, q: [opening.id], h: transcriptDigest(g, history), at: now, s: [], x: [], f: false, ...(channel ? { c: channel } : {}) };
  return { reply: opening.question, answers: 0, done: false, mode: 'llm', tactic: opening.id, token: issue(token, key) };
}

/** Strict guard / visitor alternation, starting and ending with the guard. */
function alternates(history: readonly WireTurn[]): boolean {
  return history.every((t, i) => t.role === (i % 2 === 0 ? 'guard' : 'visitor') && (t.role === 'visitor' || !t.signals));
}

function isGameToken(d: unknown): d is GameToken {
  const t = d as GameToken;
  return (
    !!t &&
    typeof t.g === 'string' &&
    Number.isInteger(t.n) &&
    Array.isArray(t.q) &&
    t.q.every((id) => tacticById(id) !== undefined) &&
    t.q.length === t.n + 1 &&
    typeof t.h === 'string' &&
    typeof t.at === 'number' &&
    Array.isArray(t.s) &&
    Array.isArray(t.x) &&
    t.s.length === t.n &&
    t.x.length === t.n
  );
}

/** The game and question a token is for, when it is genuine and current (to count tries before any work). */
export function peekToken(token: string, { now = Date.now(), key }: { now?: number; key?: Buffer } = {}): { gameId: string; n: number } | null {
  const checked = verify<GameToken>(TOKEN_PURPOSE, token, { now, key });
  return checked.ok && isGameToken(checked.data) ? { gameId: checked.data.g, n: checked.data.n + 1 } : null;
}

/** One answer: verify the token and the transcript, check the measurements, play the turn, sign the next question. */
export async function answerGame(req: AnswerRequest, { chat, now = Date.now(), rand = Math.random, key }: GameDeps): Promise<AnswerOutcome> {
  const checked = verify<GameToken>(TOKEN_PURPOSE, req.token, { now, key });
  if (!checked.ok) {
    const reason = checked.reason === 'expired' ? 'expired' : 'token';
    return { ok: false, reason, message: MESSAGES[reason] };
  }
  const token = checked.data;
  if (!isGameToken(token)) return { ok: false, reason: 'token', message: MESSAGES.token };
  if (token.n >= MAX_ANSWERS) return { ok: false, reason: 'finished', message: MESSAGES.finished };
  const history = req.history as WireTurn[];
  if (history.length !== 2 * token.n + 1 || !alternates(history) || transcriptDigest(token.g, history) !== token.h) {
    return { ok: false, reason: 'transcript', message: MESSAGES.transcript };
  }

  const raw = req.answer.text;
  const clean = sanitizeText(raw, { maxLength: ANSWER_MAX_CHARS });
  if (!clean) return { ok: false, reason: 'empty', message: MESSAGES.empty };
  const signals = req.answer.signals;
  const serverMs = Math.max(0, now - token.at);
  const forged = checkSignals({ raw, clean, signals, serverMs });
  if (hadHiddenCharacters(raw)) forged.push('hidden');

  const answered: WireTurn = { role: 'visitor', text: clean, ...(signals ? { signals } : {}) };
  const full: Turn[] = [...history, answered];
  const result = await playTurn(
    { history: full, tactics: token.q, readings: token.s, forged: [...token.x, forged], fallbackAnnounced: token.f, channel: token.c },
    chat,
    rand,
  );

  const record: TurnRecord = { gameId: token.g, n: token.n + 1, answer: clean, signals, forged, serverMs, result };
  const response: GuardResponse = {
    reply: result.reply,
    answer: clean,
    answers: result.answers,
    done: result.done,
    mode: result.mode,
    ...(result.verdict ? { verdict: result.verdict } : {}),
  };
  if (!result.done && result.next) {
    const nextHistory: WireTurn[] = [...full.map(({ role, text, signals: s }) => ({ role, text, ...(s ? { signals: s } : {}) })), { role: 'guard', text: result.reply }];
    const next: GameToken = {
      g: token.g,
      n: token.n + 1,
      q: [...token.q, result.next.id],
      h: transcriptDigest(token.g, nextHistory),
      at: now,
      s: [...token.s, result.reading],
      x: [...token.x, forged],
      f: result.fallbackAnnounced,
      ...(token.c ? { c: token.c } : {}),
    };
    response.tactic = result.next.id;
    response.token = issue(next, key);
  }
  return { ok: true, response, record };
}
