/**
 * What the museum stores, and the one interface every storage adapter implements.
 * Times are epoch milliseconds. Text fields are already scrubbed and cut by the caller
 * (`src/server/telemetry`), and are null when the visitor opted out.
 */

import type { GuestbookEntry, GuestbookOrigin, GuestbookStatus, GuestbookVerdict } from '@/modules/guestbook/entry';

export type RepositoryKind = 'postgres' | 'sqlite' | 'memory';
export type GuardVerdict = 'human' | 'machine' | 'unknown';
export type DetectorSource = 'web' | 'mcp';

/** One browser, known only by a random id it made itself. */
export interface VisitRecord {
  visitorId: string;
  optedOut: boolean;
  locale?: string | null;
  isMobile?: boolean | null;
  /** HMAC of the truncated IP with a key that rotates daily; erased after 7 days. */
  ipHmac?: string | null;
  at?: number;
}

/** One fact from the event bus (`src/lib/events`), flattened. */
export interface EventRecord {
  visitorId: string | null;
  type: string;
  path?: string | null;
  data?: Record<string, string | number | boolean> | null;
  /** When it happened in the browser. */
  at: number;
}

export interface GuardScores {
  signal?: number | null;
  llm?: number | null;
  total?: number | null;
}

/** One answer given to the Guard, with what the Guard made of it. */
export interface GuardTurnRecord {
  visitorId: string | null;
  gameId: string | null;
  n: number;
  answer: string | null;
  answerSha256: string | null;
  signals?: unknown;
  scores?: GuardScores | null;
  verdict?: GuardVerdict | null;
  confidence?: number | null;
  model?: string | null;
  latencyMs?: number | null;
  optedOut: boolean;
  ipHmac?: string | null;
  at?: number;
}

/** One text passed to the truth detector, from the site or through MCP. */
export interface DetectorRunRecord {
  visitorId: string | null;
  source: DetectorSource;
  text: string | null;
  textSha256: string;
  textLength: number;
  score: number | null;
  band: string | null;
  confidence: number | null;
  llmUsed: boolean;
  summary?: unknown;
  model?: string | null;
  latencyMs?: number | null;
  optedOut: boolean;
  ipHmac?: string | null;
  at?: number;
}

export interface McpCallRecord {
  tool: string;
  /** Argument names and sizes only, never the argument text. */
  argsSummary: string | null;
  clientName: string | null;
  clientVersion?: string | null;
  ok: boolean;
  latencyMs?: number | null;
  ipHmac?: string | null;
  at?: number;
}

export interface AchievementRecord {
  visitorId: string;
  achievementId: string;
  at?: number;
}

/** A signature to store. It starts `pending` until the admin approves it. */
export interface GuestbookInput {
  name: string;
  message: string;
  verdict: GuestbookVerdict;
  origin: GuestbookOrigin;
  /** Keyed hash of the visitor (or of the AI client); erased after 7 days. */
  visitorHash?: string | null;
  at?: number;
}

export interface GuestbookQuery {
  /** One status, or every one (the admin list). */
  status: GuestbookStatus | 'all';
  limit: number;
}

export interface Count {
  key: string;
  count: number;
}

export interface AdminSummary {
  kind: RepositoryKind;
  counts: {
    visitors: number;
    events: number;
    guardTurns: number;
    guardGames: number;
    detectorRuns: number;
    mcpCalls: number;
    achievements: number;
  };
  /** Final guard verdicts. */
  verdicts: Count[];
  /** Detector bands. */
  bands: Count[];
  eventTypes: Count[];
  mcpTools: Count[];
  achievements: Count[];
}

/** A stored visitor text, for the admin view. Always rendered as text, never as HTML. */
export interface RecentInput {
  kind: 'guard' | 'detector';
  at: number;
  visitorId: string | null;
  text: string;
  detail: string;
}

export const EXPORT_TABLES = ['visitors', 'events', 'guard_turns', 'detector_runs', 'mcp_calls', 'achievements'] as const;
export type ExportTable = (typeof EXPORT_TABLES)[number];

export interface PurgeReport {
  /** Raw texts set to null (older than 90 days). */
  texts: number;
  /** IP HMACs erased (older than 7 days). */
  ipHashes: number;
  /** Rows deleted (older than 13 months, expired counters). */
  rows: number;
}

export interface HitResult {
  ok: boolean;
  count: number;
  /** When the current window ends (epoch ms). */
  resetAt: number;
}

export interface BudgetResult {
  ok: boolean;
  used: number;
  limit: number;
}

export interface Repository {
  readonly kind: RepositoryKind;

  recordVisit(visit: VisitRecord): Promise<void>;
  recordEvents(events: EventRecord[]): Promise<void>;
  recordGuardTurn(turn: GuardTurnRecord): Promise<void>;
  recordDetectorRun(run: DetectorRunRecord): Promise<void>;
  recordMcpCall(call: McpCallRecord): Promise<void>;
  recordAchievement(unlock: AchievementRecord): Promise<void>;

  /** Stores a signature as `pending`. */
  addGuestbookEntry(entry: GuestbookInput): Promise<GuestbookEntry>;
  /** Newest first. */
  listGuestbook(query: GuestbookQuery): Promise<GuestbookEntry[]>;
  /** Moderation; false when there is no such entry. */
  setGuestbookStatus(id: string, status: GuestbookStatus): Promise<boolean>;

  summary(): Promise<AdminSummary>;
  recentInputs(limit: number): Promise<RecentInput[]>;
  exportRows(table: ExportTable, limit: number): Promise<Record<string, unknown>[]>;

  /** Applies the retention rules (see `RETENTION`). */
  purge(now?: number): Promise<PurgeReport>;
  /** Erases everything linked to one visitor id; returns the number of rows deleted. */
  forgetVisitor(visitorId: string): Promise<number>;

  /** Fixed-window counter: counts one hit for `key`; `ok` is false past `limit` in the window. */
  hit(key: string, windowMs: number, limit: number, now?: number): Promise<HitResult>;
  /** Daily (UTC) budget: adds `amount` to today's total for `key`; `ok` is false past `limit`. */
  spend(key: string, amount: number, limit: number, now?: number): Promise<BudgetResult>;

  /** Expiring counters (the security helpers' `CounterStore`, see `counters.ts`). */
  counterIncr(key: string, by: number, ttlMs: number, now: number): Promise<number>;
  counterGet(key: string, now: number): Promise<number>;
  counterMax(key: string, value: number, ttlMs: number, now: number): Promise<number>;

  close(): Promise<void>;
}

/** How long things are kept. */
export const RETENTION = {
  textDays: 90,
  ipDays: 7,
  rowDays: 395,
  budgetDays: 7,
} as const;

export const DAY_MS = 86_400_000;

/** The retention cut-offs for a purge at `now`. */
export function retentionCutoffs(now: number) {
  return {
    text: now - RETENTION.textDays * DAY_MS,
    ip: now - RETENTION.ipDays * DAY_MS,
    rows: now - RETENTION.rowDays * DAY_MS,
    budgetDay: utcDay(now - RETENTION.budgetDays * DAY_MS),
  };
}

/** `YYYY-MM-DD` in UTC. */
export function utcDay(now: number): string {
  return new Date(now).toISOString().slice(0, 10);
}

/** The start of the fixed window containing `now`. */
export function windowStart(now: number, windowMs: number): number {
  return Math.floor(now / windowMs) * windowMs;
}
