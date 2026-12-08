import postgres from 'postgres';
import { createSqlRepository, type Row, type SqlDriver } from './sql';
import type { Repository } from './types';

/**
 * Production: Postgres (e.g. Neon through the Vercel Marketplace) with the `postgres` client.
 * Serverless-friendly: a tiny pool, idle connections closed after 20 s, no prepared statements
 * (pooled URLs through PgBouncer in transaction mode don't keep them).
 */

/** The part of the `postgres` client this driver uses, so tests can pass a fake. */
export interface PgQueryable {
  unsafe(query: string, params?: unknown[]): PromiseLike<Iterable<Row> & { count?: number }>;
}
export interface PgClient extends PgQueryable {
  begin<T>(callback: (tx: PgQueryable) => Promise<T>): PromiseLike<T>;
  end(options?: { timeout?: number }): Promise<void>;
}

/** An arbitrary constant: the advisory lock held while migrating. */
export const MIGRATION_LOCK = 2046_2026;

export function createPostgresDriver(sql: PgClient): SqlDriver {
  const params = (list: unknown[] = []) => list.map((value) => (value === undefined ? null : value));
  return {
    kind: 'postgres',
    async run(query, list) {
      const result = await sql.unsafe(query, params(list));
      return Number(result.count ?? 0);
    },
    async all(query, list) {
      return [...(await sql.unsafe(query, params(list)))];
    },
    async transaction(statements) {
      await sql.begin(async (tx) => {
        await tx.unsafe(`select pg_advisory_xact_lock(${MIGRATION_LOCK})`);
        for (const { sql: query, params: list } of statements) await tx.unsafe(query, params(list));
      });
    },
    close: () => sql.end({ timeout: 5 }),
  };
}

/** The connection string, from the names Vercel's Postgres integrations use. */
export function databaseUrl(env: Record<string, string | undefined> = process.env): string | null {
  return env.DATABASE_URL || env.POSTGRES_URL || null;
}

export function createPostgresClient(url: string): PgClient {
  const client = postgres(url, {
    max: 3,
    idle_timeout: 20,
    connect_timeout: 10,
    max_lifetime: 60 * 10,
    prepare: false,
    onnotice: () => {},
    connection: { application_name: 'musee-2046' },
    // Times are epoch ms in bigint columns: read them back as numbers.
    types: {
      bigint: {
        to: 20,
        from: [20],
        serialize: (value: number) => String(value),
        parse: (value: string) => Number(value),
      },
    },
  });
  return client as unknown as PgClient;
}

export function createPostgresRepository(client: PgClient, clock?: () => number): Repository {
  return createSqlRepository(createPostgresDriver(client), clock);
}
