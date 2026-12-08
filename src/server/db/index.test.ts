// @vitest-environment node
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { counterStore, setCounterStore } from '@/server/security/store';
import {
  chooseRepositoryKind,
  counterStoreFor,
  createMemoryRepository,
  createRepository,
  getRepository,
  installSharedCounters,
  makeResilient,
  type Repository,
  setRepositoryForTests,
} from './index';

afterEach(() => {
  setRepositoryForTests();
  setCounterStore(null);
});

function broken(): Repository {
  const fail = async () => {
    throw new Error('db down');
  };
  return {
    kind: 'postgres',
    recordVisit: fail,
    recordEvents: fail,
    recordGuardTurn: fail,
    recordDetectorRun: fail,
    recordMcpCall: fail,
    recordAchievement: fail,
    summary: fail,
    recentInputs: fail,
    exportRows: fail,
    purge: fail,
    forgetVisitor: fail,
    hit: fail,
    spend: fail,
    counterIncr: fail,
    counterGet: fail,
    counterMax: fail,
    close: fail,
  } as unknown as Repository;
}

describe('chooseRepositoryKind', () => {
  it('prefers Postgres when a URL is set, then SQLite locally, memory on Vercel and in tests', () => {
    expect(chooseRepositoryKind({ DATABASE_URL: 'postgres://x' })).toBe('postgres');
    expect(chooseRepositoryKind({ POSTGRES_URL: 'postgres://x', VERCEL: '1' })).toBe('postgres');
    expect(chooseRepositoryKind({ VERCEL: '1' })).toBe('memory');
    expect(chooseRepositoryKind({ NODE_ENV: 'test' })).toBe('memory');
    expect(chooseRepositoryKind({ NODE_ENV: 'development' })).toBe('sqlite');
    expect(chooseRepositoryKind({ MUSEE_DB: 'memory', DATABASE_URL: 'x' })).toBe('memory');
    expect(chooseRepositoryKind({ MUSEE_DB: 'sqlite', VERCEL: '1' })).toBe('sqlite');
    expect(chooseRepositoryKind({ MUSEE_DB: 'postgres' })).toBe('postgres');
  });
});

describe('makeResilient', () => {
  it('swallows write failures, logs once a minute, and falls back to memory counters', async () => {
    const logger = { warn: vi.fn() };
    const repo = makeResilient(broken(), logger);
    await expect(repo.recordVisit({ visitorId: 'v', optedOut: false })).resolves.toBeUndefined();
    await repo.recordEvents([]);
    await repo.recordGuardTurn({} as never);
    await repo.recordDetectorRun({} as never);
    await repo.recordMcpCall({} as never);
    await repo.recordAchievement({} as never);
    expect(logger.warn).toHaveBeenCalledTimes(1);
    expect(logger.warn.mock.calls[0][0]).toContain('db down');
    expect(await repo.purge()).toEqual({ texts: 0, ipHashes: 0, rows: 0 });
    expect((await repo.hit('k', 1000, 1, 0)).count).toBe(1);
    expect((await repo.hit('k', 1000, 1, 1)).ok).toBe(false);
    expect((await repo.spend('k', 3, 2, 0)).ok).toBe(false);
    expect(await repo.counterIncr('c', 2, 1000, 0)).toBe(2);
    expect(await repo.counterGet('c', 1)).toBe(2);
    expect(await repo.counterMax('c', 5, 1000, 1)).toBe(5);
    await expect(repo.close()).resolves.toBeUndefined();
  });

  it('lets reads fail so the admin view can say so', async () => {
    const repo = makeResilient(broken(), { warn: vi.fn() });
    await expect(repo.summary()).rejects.toThrow('db down');
    await expect(repo.recentInputs(5)).rejects.toThrow();
    await expect(repo.exportRows('events', 5)).rejects.toThrow();
    await expect(repo.forgetVisitor('x')).rejects.toThrow();
  });

  it('passes through when the store works', async () => {
    const repo = makeResilient(createMemoryRepository(), { warn: vi.fn() });
    await repo.recordMcpCall({ tool: 't', argsSummary: null, clientName: null, ok: true });
    expect((await repo.summary()).counts.mcpCalls).toBe(1);
    expect(await repo.recentInputs(5)).toEqual([]);
    expect(await repo.exportRows('mcp_calls', 5)).toHaveLength(1);
    expect(await repo.forgetVisitor('x')).toBe(0);
    expect((await repo.purge()).rows).toBe(0);
    expect((await repo.spend('k', 1, 2)).ok).toBe(true);
  });
});

describe('createRepository', () => {
  it('uses memory in tests, and warns in production without a database', () => {
    const logger = { warn: vi.fn() };
    expect(createRepository({ NODE_ENV: 'test' }, logger).kind).toBe('memory');
    expect(logger.warn).not.toHaveBeenCalled();
    expect(createRepository({ NODE_ENV: 'production', VERCEL: '1' }, logger).kind).toBe('memory');
    expect(logger.warn).toHaveBeenCalledWith(expect.stringContaining('no DATABASE_URL'));
  });

  it('falls back to memory when the chosen store cannot start', () => {
    const logger = { warn: vi.fn() };
    expect(createRepository({ MUSEE_DB: 'postgres' }, logger).kind).toBe('memory');
    expect(logger.warn).toHaveBeenCalledWith(expect.stringContaining('postgres unavailable'));
  });

  it('opens SQLite at the configured path and Postgres from the URL', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'musee-db-'));
    const sqlite = createRepository({ MUSEE_DB: 'sqlite', MUSEE_SQLITE_PATH: join(dir, 'x.db') }, { warn: vi.fn() });
    expect(sqlite.kind).toBe('sqlite');
    await sqlite.close();
    rmSync(dir, { recursive: true, force: true });
    const pg = createRepository({ DATABASE_URL: 'postgres://u:p@127.0.0.1:1/x' }, { warn: vi.fn() });
    expect(pg.kind).toBe('postgres');
    await pg.close();
  });

  it('memoises the instance repository and allows a test double', () => {
    const first = getRepository();
    expect(getRepository()).toBe(first);
    const fake = createMemoryRepository();
    setRepositoryForTests(fake);
    expect(getRepository()).toBe(fake);
  });
});

describe('shared counters', () => {
  it('plugs Postgres counters into the security limits, not the others', async () => {
    const memory = createMemoryRepository();
    expect(installSharedCounters(memory)).toBe(false);
    const shared = { ...memory, kind: 'postgres' as const };
    const before = counterStore();
    expect(installSharedCounters(shared)).toBe(true);
    expect(counterStore()).not.toBe(before);
    const store = counterStoreFor(memory);
    expect(await store.incr('a', 1, 1000, 0)).toBe(1);
    expect(await store.get('a', 1)).toBe(1);
    expect(await store.max('a', 4, 1000, 1)).toBe(4);
  });
});
