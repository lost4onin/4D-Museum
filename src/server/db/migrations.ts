/**
 * The schema, as ordered migrations. Each statement is idempotent (`if not exists`), so running
 * them twice, or from two instances at once, is harmless. Written in Postgres syntax; the SQLite
 * driver maps the few differences (see `toSqlite`).
 *
 * Times are epoch milliseconds (bigint) so both engines store and compare them the same way.
 */

export interface Migration {
  id: number;
  name: string;
  statements: string[];
}

export const MIGRATIONS: Migration[] = [
  {
    id: 1,
    name: 'initial schema',
    statements: [
      `create table if not exists visitor (
        id text primary key,
        first_seen bigint not null,
        last_seen bigint not null,
        opted_out boolean not null default false,
        locale text,
        is_mobile boolean,
        ip_hmac text
      )`,
      `create table if not exists museum_event (
        id bigserial primary key,
        visitor_id text,
        type text not null,
        path text,
        data jsonb,
        at bigint not null,
        created_at bigint not null
      )`,
      `create table if not exists guard_turn (
        id bigserial primary key,
        visitor_id text,
        game_id text,
        n integer not null,
        answer text,
        answer_sha256 text,
        signals jsonb,
        signal_score integer,
        llm_score integer,
        total_score integer,
        verdict text,
        confidence integer,
        model text,
        latency_ms integer,
        opted_out boolean not null default false,
        ip_hmac text,
        created_at bigint not null
      )`,
      `create table if not exists detector_run (
        id bigserial primary key,
        visitor_id text,
        source text not null,
        text text,
        text_sha256 text not null,
        text_length integer not null,
        score integer,
        band text,
        confidence real,
        llm_used boolean not null default false,
        summary jsonb,
        model text,
        latency_ms integer,
        opted_out boolean not null default false,
        ip_hmac text,
        created_at bigint not null
      )`,
      `create table if not exists mcp_call (
        id bigserial primary key,
        tool text not null,
        args_summary text,
        client_name text,
        client_version text,
        ok boolean not null,
        latency_ms integer,
        ip_hmac text,
        created_at bigint not null
      )`,
      `create table if not exists achievement_unlock (
        visitor_id text not null,
        achievement_id text not null,
        created_at bigint not null,
        primary key (visitor_id, achievement_id)
      )`,
      `create table if not exists rate_counter (
        key text primary key,
        window_start bigint not null,
        count integer not null,
        expires_at bigint not null
      )`,
      `create table if not exists daily_budget (
        key text not null,
        day text not null,
        used integer not null,
        primary key (key, day)
      )`,
      'create index if not exists museum_event_created_idx on museum_event (created_at)',
      'create index if not exists museum_event_visitor_idx on museum_event (visitor_id)',
      'create index if not exists guard_turn_created_idx on guard_turn (created_at)',
      'create index if not exists guard_turn_visitor_idx on guard_turn (visitor_id)',
      'create index if not exists detector_run_created_idx on detector_run (created_at)',
      'create index if not exists detector_run_visitor_idx on detector_run (visitor_id)',
      'create index if not exists mcp_call_created_idx on mcp_call (created_at)',
    ],
  },
  {
    id: 2,
    name: 'shared counters for the security limits',
    statements: [
      `create table if not exists counter (
        key text primary key,
        value bigint not null,
        expires_at bigint not null
      )`,
      'create index if not exists counter_expires_idx on counter (expires_at)',
    ],
  },
  {
    id: 3,
    name: 'guestbook',
    statements: [
      `create table if not exists guestbook_entry (
        id text primary key,
        created_at bigint not null,
        name text not null,
        message text not null,
        verdict text not null,
        origin text not null,
        status text not null default 'pending',
        visitor_hash text
      )`,
      'create index if not exists guestbook_status_idx on guestbook_entry (status, created_at)',
    ],
  },
];

export const MIGRATIONS_TABLE = `create table if not exists schema_migration (
  id integer primary key,
  name text not null,
  applied_at bigint not null
)`;

/** Postgres SQL → SQLite: `$n` → `?n`, no `::type` casts, `bigserial primary key` → rowid alias. */
export function toSqlite(sql: string): string {
  return sql
    .replaceAll(/\bbigserial primary key\b/g, 'integer primary key autoincrement')
    .replaceAll(/\bjsonb\b/g, 'text')
    .replaceAll(/::[a-z0-9]+/g, '')
    .replaceAll(/\$(\d+)/g, '?$1');
}
