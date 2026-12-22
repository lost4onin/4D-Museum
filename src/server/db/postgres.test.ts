// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { toSqlite } from './migrations';
import { createPostgresClient, createPostgresDriver, createPostgresRepository, databaseUrl, MIGRATION_LOCK, type PgClient } from './postgres';
import { repositoryContract } from './repository.test.helper';
import { openSqliteDatabase, sqliteParam } from './sqlite';

/**
 * A fake `postgres` client that executes the Postgres SQL on an in-memory SQLite database, so the
 * Postgres code path (queries, parameters, results, transactions) runs for real.
 */
function fakePg() {
  const db = openSqliteDatabase(':memory:');
  const log: { query: string; params: unknown[] }[] = [];
  const unsafe = async (query: string, params: unknown[] = []) => {
    log.push({ query, params });
    if (query.includes('pg_advisory_xact_lock')) return Object.assign([], { count: 1 });
    const statement = db.prepare(toSqlite(query));
    const bound = params.map(sqliteParam);
    if (/\breturning\b/i.test(query) || /^\s*select/i.test(query)) {
      const rows = statement.all(...bound) as Record<string, unknown>[];
      return Object.assign(rows, { count: rows.length });
    }
    return Object.assign([], { count: Number(statement.run(...bound).changes) });
  };
  const client: PgClient & { log: typeof log; ended: boolean } = {
    log,
    ended: false,
    unsafe,
    begin: async (callback) => callback({ unsafe }),
    async end() {
      client.ended = true;
      db.close();
    },
  };
  return client;
}

repositoryContract('postgres (fake)', () => createPostgresRepository(fakePg()));

describe('postgres adapter', () => {
  it('migrates inside a transaction holding the advisory lock, once', async () => {
    const pg = fakePg();
    const repo = createPostgresRepository(pg);
    await repo.summary();
    await repo.summary();
    const locks = pg.log.filter((entry) => entry.query.includes(`pg_advisory_xact_lock(${MIGRATION_LOCK})`));
    expect(locks).toHaveLength(3); // one per migration
    expect(pg.log.filter((entry) => entry.query.startsWith('create table if not exists visitor'))).toHaveLength(1);
    expect(repo.kind).toBe('postgres');
    await repo.close();
    expect(pg.ended).toBe(true);
  });

  it('sends undefined parameters as null and JSON as jsonb text', async () => {
    const pg = fakePg();
    const repo = createPostgresRepository(pg);
    await repo.recordEvents([{ visitorId: null, type: 'a.b', data: { x: 1 }, at: 1 }]);
    const insert = pg.log.find((entry) => entry.query.startsWith('insert into museum_event'));
    expect(insert?.query).toContain('$4::jsonb');
    expect(insert?.params).toEqual([null, 'a.b', null, '{"x":1}', 1, expect.any(Number)]);
    await repo.close();
  });

  it('reads the row count from the result', async () => {
    const unsafe = vi.fn(async () => Object.assign([], { count: 3 }));
    const driver = createPostgresDriver({ unsafe, begin: vi.fn(), end: vi.fn(async () => {}) });
    expect(await driver.run('delete from x where a = $1', [undefined])).toBe(3);
    expect(unsafe).toHaveBeenCalledWith('delete from x where a = $1', [null]);
    const noCount = createPostgresDriver({ unsafe: async () => [], begin: vi.fn(), end: vi.fn(async () => {}) });
    expect(await noCount.run('select 1')).toBe(0);
  });

  it('finds the connection string under Vercel’s names', () => {
    expect(databaseUrl({ DATABASE_URL: 'a', POSTGRES_URL: 'b' })).toBe('a');
    expect(databaseUrl({ POSTGRES_URL: 'b' })).toBe('b');
    expect(databaseUrl({})).toBeNull();
  });

  it('builds a lazy client without connecting', async () => {
    const client = createPostgresClient('postgres://user:pass@127.0.0.1:1/musee');
    expect(typeof client.unsafe).toBe('function');
    await client.end({ timeout: 0 });
  });
});
