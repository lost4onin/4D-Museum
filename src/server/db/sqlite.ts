import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { DatabaseSync, StatementSync } from 'node:sqlite';
import { toSqlite } from './migrations';
import { createSqlRepository, type Row, type SqlDriver } from './sql';
import type { Repository } from './types';

/**
 * Local development: a file database through Node's built-in `node:sqlite` (Node ≥ 22.5).
 * Loaded with `process.getBuiltinModule` so bundlers never try to resolve it.
 */

export const DEFAULT_SQLITE_PATH = join('.data', 'musee.db');

type SqliteModule = typeof import('node:sqlite');

function loadSqlite(): SqliteModule {
  const mod = process.getBuiltinModule?.('node:sqlite') as SqliteModule | undefined;
  if (!mod) throw new Error('node:sqlite is not available in this Node version');
  return mod;
}

/** SQLite has no booleans or objects: store 0/1 and JSON text. */
export function sqliteParam(value: unknown): string | number | bigint | null | Uint8Array {
  if (value === undefined || value === null) return null;
  if (typeof value === 'boolean') return value ? 1 : 0;
  if (typeof value === 'number' || typeof value === 'string' || typeof value === 'bigint') return value;
  if (value instanceof Uint8Array) return value;
  return JSON.stringify(value);
}

export function createSqliteDriver(db: DatabaseSync): SqlDriver {
  const cache = new Map<string, StatementSync>();
  const prepare = (sql: string) => {
    let statement = cache.get(sql);
    if (!statement) {
      statement = db.prepare(toSqlite(sql));
      cache.set(sql, statement);
    }
    return statement;
  };
  const bind = (params: unknown[] = []) => params.map(sqliteParam);

  return {
    kind: 'sqlite',
    async run(sql, params) {
      return Number(prepare(sql).run(...bind(params)).changes);
    },
    async all(sql, params) {
      return prepare(sql).all(...bind(params)) as Row[];
    },
    async transaction(statements) {
      db.exec('begin immediate');
      try {
        for (const { sql, params } of statements) prepare(sql).run(...bind(params));
        db.exec('commit');
      } catch (error) {
        db.exec('rollback');
        throw error;
      }
    },
    async close() {
      cache.clear();
      db.close();
    },
  };
}

/** Opens (and creates) the database file; the folder gets its own `.gitignore` so it never lands in git. */
export function openSqliteDatabase(path: string = DEFAULT_SQLITE_PATH): DatabaseSync {
  const { DatabaseSync: Database } = loadSqlite();
  if (path !== ':memory:') {
    const dir = dirname(path);
    mkdirSync(dir, { recursive: true });
    const ignore = join(dir, '.gitignore');
    if (!existsSync(ignore)) writeFileSync(ignore, '*\n');
  }
  const db = new Database(path);
  db.exec('pragma journal_mode = wal; pragma busy_timeout = 3000; pragma foreign_keys = on;');
  return db;
}

export function createSqliteRepository(path: string = DEFAULT_SQLITE_PATH, clock?: () => number): Repository {
  return createSqlRepository(createSqliteDriver(openSqliteDatabase(path)), clock);
}
