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

/** Keeps the newest `MAX_ROWS` rows so a long-lived instance can't grow without bound. */
function pushCapped<T>(rows: T[], row: T): void {
  rows.push(row);
  if (rows.length > MAX_ROWS) rows.splice(0, rows.length - MAX_ROWS);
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

export function createMemoryRepository(clock: () => number = Date.now): Repository {
  const visitors = new Map<string, Visitor>();
  const events: StoredEvent[] = [];
  const turns: StoredTurn[] = [];
  const runs: StoredRun[] = [];
  const calls: StoredCall[] = [];
  const unlocks: StoredUnlock[] = [];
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
      let texts = 0;
      let ipHashes = 0;
      for (const t of turns) {
        if (t.createdAt < cut.text && t.answer !== null) {
          t.answer = null;
          texts++;
        }
        if (t.createdAt < cut.ip && t.ipHmac) {
          t.ipHmac = null;
          ipHashes++;
        }
      }
      for (const r of runs) {
        if (r.createdAt < cut.text && r.text !== null) {
          r.text = null;
          texts++;
        }
        if (r.createdAt < cut.ip && r.ipHmac) {
          r.ipHmac = null;
          ipHashes++;
        }
      }
      for (const c of calls) {
        if (c.createdAt < cut.ip && c.ipHmac) {
          c.ipHmac = null;
          ipHashes++;
        }
      }
      for (const v of visitors.values()) {
        if (v.lastSeen < cut.ip && v.ipHmac) {
          v.ipHmac = null;
          ipHashes++;
        }
      }
      let rows = 0;
      const keep = <T extends Stamped>(list: T[]) => {
        const before = list.length;
        const kept = list.filter((row) => row.createdAt >= cut.rows);
        list.splice(0, list.length, ...kept);
        rows += before - kept.length;
      };
      keep(events);
      keep(turns);
      keep(runs);
      keep(calls);
      for (const [key, counter] of counters) {
        if (counter.expiresAt < now) {
          counters.delete(key);
          rows++;
        }
      }
      for (const [key, entry] of shared) {
        if (entry.expiresAt <= now) {
          shared.delete(key);
          rows++;
        }
      }
      for (const key of budgets.keys()) {
        if (key.slice(0, 10) < cut.budgetDay) {
          budgets.delete(key);
          rows++;
        }
      }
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
