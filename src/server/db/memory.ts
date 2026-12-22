import { randomUUID } from 'node:crypto';
import type { GuestbookEntry } from '@/modules/guestbook/entry';
import {
  type AchievementRecord,
  type AdminSummary,
  type Count,
  type DetectorRunRecord,
  type EventRecord,
  type ExportTable,
  type GuardTurnRecord,
  type McpCallRecord,
  type Repository,
  type VisitRecord,
  retentionCutoffs,
  utcDay,
  windowStart,
} from './types';

/**
 * Everything in this process's memory: for tests, and for production without a database
 * (then counters and data are per instance and vanish on a cold start).
 */

const MAX_ROWS = 5000;

interface Stamped {
  createdAt: number;
}

type Visitor = Required<Omit<VisitRecord, 'at'>> & { firstSeen: number; lastSeen: number };
type StoredEvent = EventRecord & Stamped & { id: number };
type StoredTurn = GuardTurnRecord & Stamped & { id: number };
type StoredRun = DetectorRunRecord & Stamped & { id: number };
type StoredCall = McpCallRecord & Stamped & { id: number };
type StoredUnlock = AchievementRecord & Stamped;
type StoredSignature = GuestbookEntry & { visitorHash: string | null };

/** Keeps the newest `MAX_ROWS` rows so a long-lived instance can't grow without bound. */
function pushCapped<T>(rows: T[], row: T): void {
  rows.push(row);
  if (rows.length > MAX_ROWS) rows.splice(0, rows.length - MAX_ROWS);
}

/** Sets `field` to null on rows older than `before`; returns how many changed. */
function clearOld<T extends Stamped, K extends keyof T>(rows: T[], field: K, before: number, onClear?: (row: T) => void): number {
  let changed = 0;
  for (const row of rows) {
    if (row.createdAt < before && row[field] !== null && row[field] !== undefined) {
      row[field] = null as T[K];
      onClear?.(row);
      changed++;
    }
  }
  return changed;
}

/** Removes rows older than `before`; returns how many. */
function dropOld<T extends Stamped>(rows: T[], before: number): number {
  const kept = rows.filter((row) => row.createdAt >= before);
  const dropped = rows.length - kept.length;
  rows.splice(0, rows.length, ...kept);
  return dropped;
}

function dropWhere<V>(map: Map<string, V>, test: (key: string, value: V) => boolean): number {
  let dropped = 0;
  for (const [key, value] of map) {
    if (test(key, value)) {
      map.delete(key);
      dropped++;
    }
  }
  return dropped;
}

export function tally(values: Iterable<string | null | undefined>, top = 50): Count[] {
  const counts = new Map<string, number>();
  for (const value of values) {
    if (!value) continue;
    counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([key, count]) => ({ key, count }))
    .sort((a, b) => b.count - a.count || a.key.localeCompare(b.key))
    .slice(0, top);
}

function publicEntry(stored: StoredSignature): GuestbookEntry {
  const entry: Partial<StoredSignature> = { ...stored };
  delete entry.visitorHash;
  return entry as GuestbookEntry;
}

export function createMemoryRepository(clock: () => number = Date.now): Repository {
  const visitors = new Map<string, Visitor>();
  const events: StoredEvent[] = [];
  const turns: StoredTurn[] = [];
  const runs: StoredRun[] = [];
  const calls: StoredCall[] = [];
  const unlocks: StoredUnlock[] = [];
  const signatures: StoredSignature[] = [];
  const counters = new Map<string, { start: number; count: number; expiresAt: number }>();
  const budgets = new Map<string, number>();
  const shared = new Map<string, { value: number; expiresAt: number }>();
  const liveCounter = (key: string, now: number) => {
    const entry = shared.get(key);
    if (entry && entry.expiresAt <= now) {
      shared.delete(key);
      return undefined;
    }
    return entry;
  };
  let nextId = 1;

  const exporters: Record<ExportTable, () => Record<string, unknown>[]> = {
    visitors: () => [...visitors.values()].map((v) => ({ ...v })),
    events: () => events.map((e) => ({ ...e })),
    guard_turns: () => turns.map((t) => ({ ...t })),
    detector_runs: () => runs.map((r) => ({ ...r })),
    mcp_calls: () => calls.map((c) => ({ ...c })),
    achievements: () => unlocks.map((u) => ({ ...u })),
  };

  return {
    kind: 'memory',

    async recordVisit(visit) {
      const at = visit.at ?? clock();
      const known = visitors.get(visit.visitorId);
      visitors.set(visit.visitorId, {
        visitorId: visit.visitorId,
        optedOut: visit.optedOut,
        locale: visit.locale ?? known?.locale ?? null,
        isMobile: visit.isMobile ?? known?.isMobile ?? null,
        ipHmac: visit.ipHmac ?? known?.ipHmac ?? null,
        firstSeen: known?.firstSeen ?? at,
        lastSeen: at,
      });
    },

    async recordEvents(batch) {
      const now = clock();
      for (const event of batch) pushCapped(events, { ...event, id: nextId++, createdAt: now });
    },

    async recordGuardTurn(turn) {
      pushCapped(turns, { ...turn, id: nextId++, createdAt: turn.at ?? clock() });
    },

    async recordDetectorRun(run) {
      pushCapped(runs, { ...run, id: nextId++, createdAt: run.at ?? clock() });
    },

    async recordMcpCall(call) {
      pushCapped(calls, { ...call, id: nextId++, createdAt: call.at ?? clock() });
    },

    async recordAchievement(unlock) {
      const known = unlocks.some((u) => u.visitorId === unlock.visitorId && u.achievementId === unlock.achievementId);
      if (!known) pushCapped(unlocks, { ...unlock, createdAt: unlock.at ?? clock() });
    },

    async addGuestbookEntry(entry) {
      const stored: StoredSignature = {
        id: randomUUID(),
        createdAt: entry.at ?? clock(),
        name: entry.name,
        message: entry.message,
        verdict: entry.verdict,
        origin: entry.origin,
        status: 'pending',
        visitorHash: entry.visitorHash ?? null,
      };
      signatures.push(stored);
      return publicEntry(stored);
    },

    async listGuestbook({ status, limit }) {
      return signatures
        .filter((s) => status === 'all' || s.status === status)
        .sort((a, b) => b.createdAt - a.createdAt)
        .slice(0, limit)
        .map(publicEntry);
    },

    async setGuestbookStatus(id, status) {
      const found = signatures.find((s) => s.id === id);
      if (found) found.status = status;
      return Boolean(found);
    },

    async summary(): Promise<AdminSummary> {
      return {
        kind: 'memory',
        counts: {
          visitors: visitors.size,
          events: events.length,
          guardTurns: turns.length,
          guardGames: new Set(turns.map((t) => t.gameId).filter(Boolean)).size,
          detectorRuns: runs.length,
          mcpCalls: calls.length,
          achievements: unlocks.length,
        },
        verdicts: tally(turns.map((t) => t.verdict)),
        bands: tally(runs.map((r) => r.band)),
        eventTypes: tally(events.map((e) => e.type), 12),
        mcpTools: tally(calls.map((c) => c.tool)),
        achievements: tally(unlocks.map((u) => u.achievementId), 30),
      };
    },

    async recentInputs(limit) {
      const guard = turns
        .filter((t) => t.answer)
        .map((t) => ({
          kind: 'guard' as const,
          at: t.createdAt,
          visitorId: t.visitorId,
          text: t.answer as string,
          detail: t.verdict ?? `réponse ${t.n}`,
        }));
      const detector = runs
        .filter((r) => r.text)
        .map((r) => ({
          kind: 'detector' as const,
          at: r.createdAt,
          visitorId: r.visitorId,
          text: r.text as string,
          detail: [r.band, r.score ?? ''].filter((v) => v !== null && v !== '').join(' '),
        }));
      return [...guard, ...detector].sort((a, b) => b.at - a.at).slice(0, limit);
    },

    async exportRows(table, limit) {
      return exporters[table]().slice(-limit).reverse();
    },

    async purge(now = clock()) {
      const cut = retentionCutoffs(now);
      const texts = clearOld(turns, 'answer', cut.text) + clearOld(runs, 'text', cut.text);
      let ipHashes =
        clearOld(turns, 'ipHmac', cut.ip) +
        clearOld(runs, 'ipHmac', cut.ip) +
        clearOld(calls, 'ipHmac', cut.ip) +
        clearOld([...visitors.values()].map((v) => ({ ...v, createdAt: v.lastSeen, ref: v })), 'ipHmac', cut.ip, (row) => {
          row.ref.ipHmac = null;
        });
      for (const s of signatures) {
        if (s.createdAt < cut.ip && s.visitorHash !== null) {
          s.visitorHash = null;
          ipHashes++;
        }
      }
      const rows =
        dropOld(events, cut.rows) +
        dropOld(turns, cut.rows) +
        dropOld(runs, cut.rows) +
        dropOld(calls, cut.rows) +
        dropWhere(counters, (_key, counter) => counter.expiresAt < now) +
        dropWhere(shared, (_key, entry) => entry.expiresAt <= now) +
        dropWhere(budgets, (key) => key.slice(0, 10) < cut.budgetDay);
      return { texts, ipHashes, rows };
    },

    async forgetVisitor(visitorId) {
      let rows = visitors.delete(visitorId) ? 1 : 0;
      for (const list of [events, turns, runs, unlocks] as { visitorId: string | null }[][]) {
        const kept = list.filter((row) => row.visitorId !== visitorId);
        rows += list.length - kept.length;
        list.splice(0, list.length, ...kept);
      }
      return rows;
    },

    async hit(key, windowMs, limit, now = clock()) {
      const start = windowStart(now, windowMs);
      const counter = counters.get(key);
      if (counter?.start === start) {
        counter.count++;
      } else {
        if (counters.size > MAX_ROWS) counters.clear();
        counters.set(key, { start, count: 1, expiresAt: start + windowMs });
      }
      const count = counters.get(key)!.count;
      return { ok: count <= limit, count, resetAt: start + windowMs };
    },

    async spend(key, amount, limit, now = clock()) {
      const id = `${utcDay(now)} ${key}`;
      const used = (budgets.get(id) ?? 0) + amount;
      budgets.set(id, used);
      return { ok: used <= limit, used, limit };
    },

    async counterIncr(key, by, ttlMs, now) {
      const entry = liveCounter(key, now);
      if (entry) {
        entry.value += by;
        return entry.value;
      }
      shared.set(key, { value: by, expiresAt: now + ttlMs });
      return by;
    },

    async counterGet(key, now) {
      return liveCounter(key, now)?.value ?? 0;
    },

    async counterMax(key, value, ttlMs, now) {
      const entry = liveCounter(key, now);
      if (entry && entry.value >= value) return entry.value;
      shared.set(key, { value, expiresAt: now + ttlMs });
      return value;
    },

    async close() {},
  };
}
