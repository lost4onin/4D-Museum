import { installSharedCounters } from './counters';
import { createMemoryRepository } from './memory';
import { createPostgresClient, createPostgresRepository, databaseUrl } from './postgres';
import { createSqliteRepository, DEFAULT_SQLITE_PATH } from './sqlite';
import type { Repository, RepositoryKind } from './types';

export * from './types';
export { createMemoryRepository } from './memory';
export { counterStoreFor, installSharedCounters } from './counters';

/**
 * `getRepository()` picks the storage once per instance:
 * - Postgres when `DATABASE_URL` or `POSTGRES_URL` is set;
 * - SQLite at `.data/musee.db` in local development (not on Vercel, not in tests);
 * - memory otherwise (tests; production without a database, with a one-time warning).
 * `MUSEE_DB=memory|sqlite|postgres` forces a choice.
 *
 * The repository it returns never throws on writes: a failing database is logged and the request
 * carries on. Rate-limit and budget counters fall back to per-instance memory.
 */

type Env = Record<string, string | undefined>;

export function chooseRepositoryKind(env: Env = process.env): RepositoryKind {
  const forced = env.MUSEE_DB;
  if (forced === 'memory' || forced === 'sqlite') return forced;
  if (forced === 'postgres' || databaseUrl(env)) return 'postgres';
  if (env.VERCEL || env.NODE_ENV === 'test' || env.VITEST) return 'memory';
  return 'sqlite';
}

type Logger = Pick<Console, 'warn'>;

const WARN_EVERY_MS = 60_000;

/** Wraps a repository so writes never throw and counters degrade to memory. Reads still throw (the admin view says so). */
export function makeResilient(inner: Repository, logger: Logger = console, fallback = createMemoryRepository()): Repository {
  let lastWarn = 0;
  const warn = (what: string, error: unknown) => {
    const now = Date.now();
    if (now - lastWarn < WARN_EVERY_MS) return;
    lastWarn = now;
    const message = error instanceof Error ? error.message : String(error);
    logger.warn(`[db] ${inner.kind}: ${what} failed (${message}); carrying on without it`);
  };
  const write =
    <A extends unknown[]>(name: string, fn: (...args: A) => Promise<void>) =>
    async (...args: A) => {
      try {
        await fn(...args);
      } catch (error) {
        warn(name, error);
      }
    };

  return {
    kind: inner.kind,
    recordVisit: write('recordVisit', (v) => inner.recordVisit(v)),
    recordEvents: write('recordEvents', (e) => inner.recordEvents(e)),
    recordGuardTurn: write('recordGuardTurn', (t) => inner.recordGuardTurn(t)),
    recordDetectorRun: write('recordDetectorRun', (r) => inner.recordDetectorRun(r)),
    recordMcpCall: write('recordMcpCall', (c) => inner.recordMcpCall(c)),
    recordAchievement: write('recordAchievement', (a) => inner.recordAchievement(a)),
    // The guestbook is the visitor's explicit act: a failure must show, not vanish into memory.
    addGuestbookEntry: (e) => inner.addGuestbookEntry(e),
    listGuestbook: (q) => inner.listGuestbook(q),
    setGuestbookStatus: (id, status) => inner.setGuestbookStatus(id, status),
    summary: () => inner.summary(),
    recentInputs: (limit) => inner.recentInputs(limit),
    exportRows: (table, limit) => inner.exportRows(table, limit),
    async purge(now) {
      try {
        return await inner.purge(now);
      } catch (error) {
        warn('purge', error);
        return { texts: 0, ipHashes: 0, rows: 0 };
      }
    },
    forgetVisitor: (id) => inner.forgetVisitor(id),
    async hit(key, windowMs, limit, now) {
      try {
        return await inner.hit(key, windowMs, limit, now);
      } catch (error) {
        warn('hit', error);
        return fallback.hit(key, windowMs, limit, now);
      }
    },
    async spend(key, amount, limit, now) {
      try {
        return await inner.spend(key, amount, limit, now);
      } catch (error) {
        warn('spend', error);
        return fallback.spend(key, amount, limit, now);
      }
    },
    async counterIncr(key, by, ttlMs, now) {
      try {
        return await inner.counterIncr(key, by, ttlMs, now);
      } catch (error) {
        warn('counterIncr', error);
        return fallback.counterIncr(key, by, ttlMs, now);
      }
    },
    async counterGet(key, now) {
      try {
        return await inner.counterGet(key, now);
      } catch (error) {
        warn('counterGet', error);
        return fallback.counterGet(key, now);
      }
    },
    async counterMax(key, value, ttlMs, now) {
      try {
        return await inner.counterMax(key, value, ttlMs, now);
      } catch (error) {
        warn('counterMax', error);
        return fallback.counterMax(key, value, ttlMs, now);
      }
    },
    async close() {
      try {
        await inner.close();
      } catch (error) {
        warn('close', error);
      }
    },
  };
}

export function createRepository(env: Env = process.env, logger: Logger = console): Repository {
  const kind = chooseRepositoryKind(env);
  try {
    if (kind === 'postgres') {
      const url = databaseUrl(env);
      if (!url) throw new Error('MUSEE_DB=postgres but neither DATABASE_URL nor POSTGRES_URL is set');
      return makeResilient(createPostgresRepository(createPostgresClient(url)), logger);
    }
    if (kind === 'sqlite') return makeResilient(createSqliteRepository(env.MUSEE_SQLITE_PATH || DEFAULT_SQLITE_PATH), logger);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    logger.warn(`[db] ${kind} unavailable (${message}); using memory`);
    return makeResilient(createMemoryRepository(), logger);
  }
  if (env.NODE_ENV === 'production') {
    logger.warn('[db] no DATABASE_URL: visitor data is kept in memory only, per instance, and lost on restart');
  }
  return makeResilient(createMemoryRepository(), logger);
}

// One repository per server instance, kept across hot reloads in development.
const slot = globalThis as typeof globalThis & { __museeRepository?: Repository };

export function getRepository(): Repository {
  if (!slot.__museeRepository) {
    slot.__museeRepository = createRepository();
    installSharedCounters(slot.__museeRepository);
  }
  return slot.__museeRepository;
}

/** Tests: replace (or with no argument, forget) the shared repository. */
export function setRepositoryForTests(repository?: Repository): void {
  slot.__museeRepository = repository;
}
