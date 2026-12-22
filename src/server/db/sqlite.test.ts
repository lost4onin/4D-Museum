// @vitest-environment node
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { repositoryContract } from './repository.test.helper';
import { createSqlRepository, migrate } from './sql';
import { createSqliteDriver, createSqliteRepository, openSqliteDatabase, sqliteParam } from './sqlite';
import { toSqlite } from './migrations';

const dir = mkdtempSync(join(tmpdir(), 'musee-db-'));
let n = 0;

// Windows can keep the database file locked for a moment after close: cleanup is best-effort.
afterAll(() => {
  try {
    rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  } catch {
    // Left in the temp folder; the OS cleans it up.
  }
});

repositoryContract('sqlite', () => createSqliteRepository(join(dir, `db-${n++}`, 'musee.db')));

describe('sqlite adapter', () => {
  it('creates the folder with a .gitignore and persists across reopen', async () => {
    const path = join(dir, 'persist', 'musee.db');
    const first = createSqliteRepository(path);
    await first.recordMcpCall({ tool: 'get_exhibit', argsSummary: 'id:15c', clientName: 'x', ok: true });
    await first.close();
    expect(readFileSync(join(dir, 'persist', '.gitignore'), 'utf8')).toBe('*\n');
    const second = createSqliteRepository(path);
    expect((await second.summary()).counts.mcpCalls).toBe(1);
    await second.close();
  });

  it('runs migrations once', async () => {
    const driver = createSqliteDriver(openSqliteDatabase(':memory:'));
    expect(await migrate(driver)).toBe(3);
    expect(await migrate(driver)).toBe(0);
    await driver.close();
  });

  it('rolls back a failing transaction', async () => {
    const driver = createSqliteDriver(openSqliteDatabase(':memory:'));
    await driver.run('create table t (x integer)');
    await expect(
      driver.transaction([{ sql: 'insert into t (x) values ($1)', params: [1] }, { sql: 'insert into nope values (1)' }]),
    ).rejects.toThrow();
    expect(await driver.all('select count(*) as c from t')).toEqual([{ c: 0 }]);
    await driver.close();
  });

  it('retries migrations after a failure', async () => {
    let calls = 0;
    const driver = createSqliteDriver(openSqliteDatabase(':memory:'));
    const flaky = {
      ...driver,
      run: async (sql: string, params?: unknown[]) => {
        if (calls++ === 0) throw new Error('down');
        return driver.run(sql, params);
      },
    };
    const repo = createSqlRepository(flaky);
    await expect(repo.summary()).rejects.toThrow('down');
    expect((await repo.summary()).counts.events).toBe(0);
    await repo.close();
  });

  it('maps parameters and Postgres syntax', () => {
    expect(sqliteParam(true)).toBe(1);
    expect(sqliteParam(false)).toBe(0);
    expect(sqliteParam(undefined)).toBeNull();
    expect(sqliteParam({ a: 1 })).toBe('{"a":1}');
    expect(sqliteParam(BigInt(3))).toBe(BigInt(3));
    const bytes = new Uint8Array([1]);
    expect(sqliteParam(bytes)).toBe(bytes);
    expect(toSqlite('insert into t (a, b) values ($1, $2::jsonb)')).toBe('insert into t (a, b) values (?1, ?2)');
    expect(toSqlite('id bigserial primary key, data jsonb')).toBe('id integer primary key autoincrement, data text');
  });
});
