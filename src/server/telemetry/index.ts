import { after } from 'next/server';
import {
  type DetectorSource,
  type EventRecord,
  type GuardScores,
  type GuardTurnRecord,
  type GuardVerdict,
  type DetectorRunRecord,
  type McpCallRecord,
  type Repository,
  getRepository,
} from '@/server/db';
import { type RequestPrivacy, optedOutHash, sha256, storableText } from './privacy';

export { readPrivacy, type RequestPrivacy } from './privacy';

/**
 * `record*()` helpers for routes: they shape a row (privacy rules applied) and write it after the
 * response is sent, with Next's `after()`. They never throw and never delay the response.
 * See README.md in this folder for how to call them.
 */

type Task = () => Promise<unknown>;

const logFailure = (error: unknown) => {
  console.warn('[telemetry] a deferred write failed', error);
};

/** Runs `task` after the response; outside a request (tests, scripts) runs it now, unawaited. */
export function schedule(task: Task): void {
  const run = () => task().catch(logFailure);
  try {
    after(run);
  } catch {
    void run();
  }
}

const PURGE_EVERY_MS = 6 * 3_600_000;
let lastPurge = 0;

/** Applies the retention rules at most every 6 hours per instance, piggybacking on traffic. */
export function maybePurge(repo: Repository = getRepository(), now: number = Date.now()): boolean {
  if (now - lastPurge < PURGE_EVERY_MS) return false;
  lastPurge = now;
  schedule(() => repo.purge(now));
  return true;
}

/** Tests only. */
export function resetPurgeClock(): void {
  lastPurge = 0;
}

const clampInt = (value: number | null | undefined, min: number, max: number): number | null =>
  typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(min, Math.round(value))) : null;

const short = (value: string | null | undefined, max = 120): string | null =>
  typeof value === 'string' && value.trim() ? value.trim().slice(0, max) : null;

// ---------- Guard ----------

export interface GuardTurnInput {
  /** Groups the turns of one interrogation (e.g. the signed game id). */
  gameId?: string | null;
  /** 1-based answer number. */
  n: number;
  /** The visitor's answer, as typed. */
  answer: string;
  /** Browser and text signals as the guard computed them (no free text inside). */
  signals?: unknown;
  scores?: GuardScores;
  /** Only on the final turn. */
  verdict?: GuardVerdict | null;
  confidence?: number | null;
  model?: string | null;
  latencyMs?: number | null;
}

export function buildGuardTurn(privacy: RequestPrivacy, input: GuardTurnInput, now = Date.now()): GuardTurnRecord {
  return {
    // Opted out (or GPC): no visitor id and no answer hash, so nothing links these rows to a person or a short answer.
    visitorId: privacy.optedOut ? null : privacy.visitorId,
    gameId: short(input.gameId, 80),
    n: clampInt(input.n, 0, 1000) ?? 0,
    answer: storableText(input.answer, privacy),
    answerSha256: privacy.optedOut ? null : sha256(input.answer),
    signals: input.signals ?? null,
    scores: {
      signal: clampInt(input.scores?.signal, -1000, 1000),
      llm: clampInt(input.scores?.llm, -1000, 1000),
      total: clampInt(input.scores?.total, -1000, 1000),
    },
    verdict: input.verdict ?? null,
    confidence: clampInt(input.confidence, 0, 100),
    model: short(input.model, 80),
    latencyMs: clampInt(input.latencyMs, 0, 600_000),
    optedOut: privacy.optedOut,
    ipHmac: privacy.ipHmac,
    at: now,
  };
}

export function recordGuardTurn(privacy: RequestPrivacy, input: GuardTurnInput): void {
  const row = buildGuardTurn(privacy, input);
  schedule(() => getRepository().recordGuardTurn(row));
  maybePurge();
}

// ---------- Detector ----------

export interface DetectorRunInput {
  source: DetectorSource;
  text: string;
  score: number | null;
  band: string | null;
  confidence?: number | null;
  llmUsed: boolean;
  /** A compact result: criteria scores, claim verdict counts… never the quoted evidence. */
  summary?: unknown;
  model?: string | null;
  latencyMs?: number | null;
}

export function buildDetectorRun(privacy: RequestPrivacy, input: DetectorRunInput, now = Date.now()): DetectorRunRecord {
  return {
    visitorId: privacy.optedOut ? null : privacy.visitorId,
    source: input.source,
    text: storableText(input.text, privacy),
    // Opted out: a hash under a key that changes every day (never the plain SHA-256, which a dictionary could reverse).
    textSha256: privacy.optedOut ? optedOutHash(input.text, now) : sha256(input.text),
    textLength: input.text.length,
    score: clampInt(input.score, 0, 100),
    band: short(input.band, 40),
    confidence: typeof input.confidence === 'number' && Number.isFinite(input.confidence) ? input.confidence : null,
    llmUsed: input.llmUsed,
    summary: input.summary ?? null,
    model: short(input.model, 80),
    latencyMs: clampInt(input.latencyMs, 0, 600_000),
    optedOut: privacy.optedOut,
    ipHmac: privacy.ipHmac,
    at: now,
  };
}

export function recordDetectorRun(privacy: RequestPrivacy, input: DetectorRunInput): void {
  const row = buildDetectorRun(privacy, input);
  schedule(() => getRepository().recordDetectorRun(row));
  maybePurge();
}

// ---------- MCP ----------

export interface McpCallInput {
  tool: string;
  args?: Record<string, unknown> | null;
  clientName?: string | null;
  clientVersion?: string | null;
  ok: boolean;
  latencyMs?: number | null;
}

/** `text:412c, fromYear=2010, futureOnly=true`: names, sizes and small values, never free text. */
export function summarizeArgs(args: Record<string, unknown> | null | undefined): string | null {
  if (!args) return null;
  const parts = Object.entries(args)
    .slice(0, 12)
    .map(([key, value]) => {
      const name = key.slice(0, 40);
      if (typeof value === 'string') return `${name}:${value.length}c`;
      if (typeof value === 'number' || typeof value === 'boolean') return `${name}=${value}`;
      if (value === null || value === undefined) return `${name}=∅`;
      if (Array.isArray(value)) return `${name}:[${value.length}]`;
      return `${name}:{}`;
    });
  return parts.length ? parts.join(', ').slice(0, 300) : null;
}

export function buildMcpCall(privacy: Pick<RequestPrivacy, 'ipHmac'>, input: McpCallInput, now = Date.now()): McpCallRecord {
  return {
    tool: short(input.tool, 80) ?? 'unknown',
    argsSummary: summarizeArgs(input.args),
    clientName: short(input.clientName, 80),
    clientVersion: short(input.clientVersion, 40),
    ok: input.ok,
    latencyMs: clampInt(input.latencyMs, 0, 600_000),
    ipHmac: privacy.ipHmac,
    at: now,
  };
}

export function recordMcpCall(privacy: Pick<RequestPrivacy, 'ipHmac'>, input: McpCallInput): void {
  const row = buildMcpCall(privacy, input);
  schedule(() => getRepository().recordMcpCall(row));
}

// ---------- Events, visits, achievements (from POST /api/events) ----------

export interface VisitInput {
  locale?: string | null;
  isMobile?: boolean | null;
}

/** Stores one batch from the browser: the visit, the events, and the achievement unlocks among them. */
export function recordEventBatch(privacy: RequestPrivacy, visit: VisitInput, events: Omit<EventRecord, 'visitorId'>[]): void {
  const visitorId = privacy.visitorId;
  if (!visitorId || privacy.optedOut) return;
  const rows: EventRecord[] = events.map((event) => ({ ...event, visitorId }));
  const unlocks = rows
    .filter((event) => event.type === 'achievement.unlocked' && typeof event.data?.id === 'string')
    .map((event) => ({ visitorId, achievementId: String(event.data?.id).slice(0, 80), at: event.at }));
  schedule(async () => {
    const repo = getRepository();
    await repo.recordVisit({
      visitorId,
      optedOut: privacy.optedOut,
      locale: short(visit.locale, 20),
      isMobile: visit.isMobile ?? null,
      ipHmac: privacy.ipHmac,
    });
    await repo.recordEvents(rows);
    for (const unlock of unlocks) await repo.recordAchievement(unlock);
  });
  maybePurge();
}
