import { randomUUID } from 'node:crypto';
import type { GuestbookEntry, GuestbookOrigin, GuestbookStatus, GuestbookVerdict } from '@/modules/guestbook/entry';
import { MIGRATIONS, MIGRATIONS_TABLE } from './migrations';
import {
  type AdminSummary,
  type Count,
  type ExportTable,
  type RecentInput,
  type Repository,
  type RepositoryKind,
  retentionCutoffs,
  utcDay,
  windowStart,
} from './types';

/**
 * One repository for both SQL engines. Queries are written once, in Postgres syntax with `$n`
 * parameters; each driver adapts them. Migrations run once per instance, before the first query.
 */

export type Row = Record<string, unknown>;

export interface SqlDriver {
  readonly kind: Exclude<RepositoryKind, 'memory'>;
  /** Runs a statement; returns the number of rows it changed. */
  run(sql: string, params?: unknown[]): Promise<number>;
  all(sql: string, params?: unknown[]): Promise<Row[]>;
  /** Runs the statements in one transaction, holding a lock so two instances never migrate at once. */
  transaction(statements: { sql: string; params?: unknown[] }[]): Promise<void>;
  close(): Promise<void>;
}

const TABLES: Record<ExportTable, { table: string; order: string }> = {
  visitors: { table: 'visitor', order: 'last_seen' },
  events: { table: 'museum_event', order: 'created_at' },
  guard_turns: { table: 'guard_turn', order: 'created_at' },
  detector_runs: { table: 'detector_run', order: 'created_at' },
  mcp_calls: { table: 'mcp_call', order: 'created_at' },
  achievements: { table: 'achievement_unlock', order: 'created_at' },
};

const json = (value: unknown): string | null => (value === undefined || value === null ? null : JSON.stringify(value));
const num = (value: unknown): number => Number(value ?? 0);
const str = (value: unknown): string | null => (value === null || value === undefined ? null : String(value));

function toEntry(row: Row): GuestbookEntry {
  return {
    id: String(row.id),
    createdAt: num(row.created_at),
    name: String(row.name),
    message: String(row.message),
    verdict: String(row.verdict) as GuestbookVerdict,
    origin: String(row.origin) as GuestbookOrigin,
    status: String(row.status) as GuestbookStatus,
  };
}

function counts(rows: Row[]): Count[] {
  return rows.map((row) => ({ key: String(row.key), count: num(row.count) }));
}

/** Runs the migrations not yet applied. Safe to call from several instances. */
export async function migrate(driver: SqlDriver, now: () => number = Date.now): Promise<number> {
  await driver.run(MIGRATIONS_TABLE);
  const applied = new Set((await driver.all('select id from schema_migration')).map((row) => num(row.id)));
  const pending = MIGRATIONS.filter((m) => !applied.has(m.id));
  for (const migration of pending) {
    await driver.transaction([
      ...migration.statements.map((sql) => ({ sql })),
      {
        sql: 'insert into schema_migration (id, name, applied_at) values ($1, $2, $3) on conflict (id) do nothing',
        params: [migration.id, migration.name, now()],
      },
    ]);
  }
  return pending.length;
}

export function createSqlRepository(driver: SqlDriver, clock: () => number = Date.now): Repository {
  let ready: Promise<unknown> | null = null;
  const ensure = () => {
    ready ??= migrate(driver, clock).catch((error: unknown) => {
      ready = null; // try again on the next call
      throw error;
    });
    return ready;
  };
  const run = async (sql: string, params?: unknown[]) => {
    await ensure();
    return driver.run(sql, params);
  };
  const all = async (sql: string, params?: unknown[]) => {
    await ensure();
    return driver.all(sql, params);
  };
  const countOf = async (sql: string) => num((await all(sql))[0]?.count);

  return {
    kind: driver.kind,

    async recordVisit(v) {
      const at = v.at ?? clock();
      await run(
        `insert into visitor (id, first_seen, last_seen, opted_out, locale, is_mobile, ip_hmac)
         values ($1, $2, $2, $3, $4, $5, $6)
         on conflict (id) do update set
           last_seen = excluded.last_seen,
           opted_out = excluded.opted_out,
           locale = coalesce(excluded.locale, visitor.locale),
           is_mobile = coalesce(excluded.is_mobile, visitor.is_mobile),
           ip_hmac = coalesce(excluded.ip_hmac, visitor.ip_hmac)`,
        [v.visitorId, at, v.optedOut, v.locale ?? null, v.isMobile ?? null, v.ipHmac ?? null],
      );
    },

    async recordEvents(events) {
      if (events.length === 0) return;
      const now = clock();
      const params: unknown[] = [];
      const values = events.map((e, i) => {
        const b = i * 6;
        params.push(e.visitorId, e.type, e.path ?? null, json(e.data), e.at, now);
        return `($${b + 1}, $${b + 2}, $${b + 3}, $${b + 4}::jsonb, $${b + 5}, $${b + 6})`;
      });
      await run(
        `insert into museum_event (visitor_id, type, path, data, at, created_at) values ${values.join(', ')}`,
        params,
      );
    },

    async recordGuardTurn(t) {
      await run(
        `insert into guard_turn (visitor_id, game_id, n, answer, answer_sha256, signals, signal_score, llm_score,
           total_score, verdict, confidence, model, latency_ms, opted_out, ip_hmac, created_at)
         values ($1, $2, $3, $4, $5, $6::jsonb, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)`,
        [
          t.visitorId,
          t.gameId,
          t.n,
          t.answer,
          t.answerSha256,
          json(t.signals),
          t.scores?.signal ?? null,
          t.scores?.llm ?? null,
          t.scores?.total ?? null,
          t.verdict ?? null,
          t.confidence ?? null,
          t.model ?? null,
          t.latencyMs ?? null,
          t.optedOut,
          t.ipHmac ?? null,
          t.at ?? clock(),
        ],
      );
    },

    async recordDetectorRun(r) {
      await run(
        `insert into detector_run (visitor_id, source, text, text_sha256, text_length, score, band, confidence,
           llm_used, summary, model, latency_ms, opted_out, ip_hmac, created_at)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb, $11, $12, $13, $14, $15)`,
        [
          r.visitorId,
          r.source,
          r.text,
          r.textSha256,
          r.textLength,
          r.score,
          r.band,
          r.confidence,
          r.llmUsed,
          json(r.summary),
          r.model ?? null,
          r.latencyMs ?? null,
          r.optedOut,
          r.ipHmac ?? null,
          r.at ?? clock(),
        ],
      );
    },

    async recordMcpCall(c) {
      await run(
        `insert into mcp_call (tool, args_summary, client_name, client_version, ok, latency_ms, ip_hmac, created_at)
         values ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [c.tool, c.argsSummary, c.clientName, c.clientVersion ?? null, c.ok, c.latencyMs ?? null, c.ipHmac ?? null, c.at ?? clock()],
      );
    },

    async recordAchievement(a) {
      await run(
        `insert into achievement_unlock (visitor_id, achievement_id, created_at) values ($1, $2, $3)
         on conflict (visitor_id, achievement_id) do nothing`,
        [a.visitorId, a.achievementId, a.at ?? clock()],
      );
    },

    async addGuestbookEntry(entry) {
      const id = randomUUID();
      const createdAt = entry.at ?? clock();
      await run(
        `insert into guestbook_entry (id, created_at, name, message, verdict, origin, status, visitor_hash)
         values ($1, $2, $3, $4, $5, $6, 'pending', $7)`,
        [id, createdAt, entry.name, entry.message, entry.verdict, entry.origin, entry.visitorHash ?? null],
      );
      return { id, createdAt, name: entry.name, message: entry.message, verdict: entry.verdict, origin: entry.origin, status: 'pending' };
    },

    async listGuestbook({ status, limit }) {
      const where = status === 'all' ? '' : 'where status = $2';
      const params = status === 'all' ? [limit] : [limit, status];
      const rows = await all(
        `select id, created_at, name, message, verdict, origin, status from guestbook_entry ${where}
         order by created_at desc limit $1`,
        params,
      );
      return rows.map(toEntry);
    },

    async setGuestbookStatus(id, status) {
      return (await run('update guestbook_entry set status = $2 where id = $1', [id, status])) > 0;
    },

    async summary(): Promise<AdminSummary> {
      const [visitors, events, guardTurns, guardGames, detectorRuns, mcpCalls, achievements] = await Promise.all([
        countOf('select count(*) as count from visitor'),
        countOf('select count(*) as count from museum_event'),
        countOf('select count(*) as count from guard_turn'),
        countOf('select count(distinct game_id) as count from guard_turn'),
        countOf('select count(*) as count from detector_run'),
        countOf('select count(*) as count from mcp_call'),
        countOf('select count(*) as count from achievement_unlock'),
      ]);
      const group = (table: string, column: string, top: number) =>
        all(
          `select ${column} as key, count(*) as count from ${table} where ${column} is not null
           group by ${column} order by count(*) desc, ${column} limit ${top}`,
        ).then(counts);
      const [verdicts, bands, eventTypes, mcpTools, unlocked] = await Promise.all([
        group('guard_turn', 'verdict', 50),
        group('detector_run', 'band', 50),
        group('museum_event', 'type', 12),
        group('mcp_call', 'tool', 50),
        group('achievement_unlock', 'achievement_id', 30),
      ]);
      return {
        kind: driver.kind,
        counts: { visitors, events, guardTurns, guardGames, detectorRuns, mcpCalls, achievements },
        verdicts,
        bands,
        eventTypes,
        mcpTools,
        achievements: unlocked,
      };
    },

    async recentInputs(limit) {
      const [guard, detector] = await Promise.all([
        all(
          `select created_at, visitor_id, answer, verdict, n from guard_turn
           where answer is not null order by created_at desc limit $1`,
          [limit],
        ),
        all(
          `select created_at, visitor_id, text, band, score from detector_run
           where text is not null order by created_at desc limit $1`,
          [limit],
        ),
      ]);
      const inputs: RecentInput[] = [
        ...guard.map((row) => ({
          kind: 'guard' as const,
          at: num(row.created_at),
          visitorId: str(row.visitor_id),
          text: String(row.answer),
          detail: str(row.verdict) ?? `réponse ${num(row.n)}`,
        })),
        ...detector.map((row) => ({
          kind: 'detector' as const,
          at: num(row.created_at),
          visitorId: str(row.visitor_id),
          text: String(row.text),
          detail: [str(row.band), str(row.score)].filter(Boolean).join(' '),
        })),
      ];
      return inputs.sort((a, b) => b.at - a.at).slice(0, limit);
    },

    async exportRows(table, limit) {
      const { table: name, order } = TABLES[table];
      return all(`select * from ${name} order by ${order} desc limit $1`, [limit]);
    },

    async purge(now = clock()) {
      const cut = retentionCutoffs(now);
      const texts =
        (await run('update guard_turn set answer = null where created_at < $1 and answer is not null', [cut.text])) +
        (await run('update detector_run set text = null where created_at < $1 and text is not null', [cut.text]));
      let ipHashes = await run('update visitor set ip_hmac = null where last_seen < $1 and ip_hmac is not null', [cut.ip]);
      for (const table of ['guard_turn', 'detector_run', 'mcp_call']) {
        ipHashes += await run(`update ${table} set ip_hmac = null where created_at < $1 and ip_hmac is not null`, [cut.ip]);
      }
      ipHashes += await run('update guestbook_entry set visitor_hash = null where created_at < $1 and visitor_hash is not null', [cut.ip]);
      let rows = 0;
      for (const table of ['museum_event', 'guard_turn', 'detector_run', 'mcp_call']) {
        rows += await run(`delete from ${table} where created_at < $1`, [cut.rows]);
      }
      rows += await run('delete from visitor where last_seen < $1', [cut.rows]);
      rows += await run('delete from rate_counter where expires_at < $1', [now]);
      rows += await run('delete from counter where expires_at < $1', [now]);
      rows += await run('delete from daily_budget where day < $1', [cut.budgetDay]);
      return { texts, ipHashes, rows };
    },

    async forgetVisitor(visitorId) {
      let rows = 0;
      for (const table of ['museum_event', 'guard_turn', 'detector_run', 'achievement_unlock']) {
        rows += await run(`delete from ${table} where visitor_id = $1`, [visitorId]);
      }
      rows += await run('delete from visitor where id = $1', [visitorId]);
      return rows;
    },

    async hit(key, windowMs, limit, now = clock()) {
      const start = windowStart(now, windowMs);
      const rows = await all(
        `insert into rate_counter (key, window_start, count, expires_at) values ($1, $2, 1, $3)
         on conflict (key) do update set
           count = case when rate_counter.window_start = excluded.window_start then rate_counter.count + 1 else 1 end,
           window_start = excluded.window_start,
           expires_at = excluded.expires_at
         returning count`,
        [key, start, start + windowMs],
      );
      const count = num(rows[0]?.count);
      return { ok: count <= limit, count, resetAt: start + windowMs };
    },

    async spend(key, amount, limit, now = clock()) {
      const rows = await all(
        `insert into daily_budget (key, day, used) values ($1, $2, $3)
         on conflict (key, day) do update set used = daily_budget.used + excluded.used
         returning used`,
        [key, utcDay(now), amount],
      );
      const used = num(rows[0]?.used);
      return { ok: used <= limit, used, limit };
    },

    async counterIncr(key, by, ttlMs, now) {
      const rows = await all(
        `insert into counter (key, value, expires_at) values ($1, $2, $3)
         on conflict (key) do update set
           value = case when counter.expires_at <= $4 then excluded.value else counter.value + excluded.value end,
           expires_at = case when counter.expires_at <= $4 then excluded.expires_at else counter.expires_at end
         returning value`,
        [key, by, now + ttlMs, now],
      );
      return num(rows[0]?.value);
    },

    async counterGet(key, now) {
      const rows = await all('select value from counter where key = $1 and expires_at > $2', [key, now]);
      return num(rows[0]?.value);
    },

    async counterMax(key, value, ttlMs, now) {
      const rows = await all(
        `insert into counter (key, value, expires_at) values ($1, $2, $3)
         on conflict (key) do update set
           value = case when counter.expires_at <= $4 or counter.value < excluded.value
             then excluded.value else counter.value end,
           expires_at = case when counter.expires_at <= $4 or counter.value < excluded.value
             then excluded.expires_at else counter.expires_at end
         returning value`,
        [key, value, now + ttlMs, now],
      );
      return num(rows[0]?.value);
    },

    close: () => driver.close(),
  };
}
