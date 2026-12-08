# Telemetry: storing what visitors do and write

Everything goes through `getRepository()` (`src/server/db`). Writes happen **after the response**
(`after()` from `next/server`), never throw, and never slow a request down.

## Calling it from a route

```ts
import { readPrivacy, recordGuardTurn, recordDetectorRun, recordMcpCall } from '@/server/telemetry';

export async function POST(request: Request) {
  const privacy = readPrivacy(request); // visitor id, opt-out / GPC, daily IP HMAC
  const started = Date.now();
  // … do the work …
  recordDetectorRun(privacy, {
    source: 'web',               // 'mcp' from the MCP tool
    text,                        // raw text: scrubbed, or dropped if the visitor objected
    score: result.score,
    band: result.band,
    confidence: result.confidence,
    llmUsed: result.llmUsed,
    summary: { criteria: …, claims: … }, // small and structured, never quoted evidence
    model: meta?.model,
    latencyMs: Date.now() - started,
  });
  return Response.json(result);
}
```

- **Guard** (`api/guard`): `recordGuardTurn(privacy, { gameId, n, answer, signals, scores: { signal, llm, total }, verdict, confidence, model, latencyMs })`.
  Call it once per answered turn; pass `verdict` and `confidence` on the final turn only. `signals` must hold numbers and
  flags, no free text.
- **Detector** (`api/truth/analyze`, and the MCP `analyze_text` tool with `source: 'mcp'`): `recordDetectorRun` as above.
- **MCP** (each tool handler): `recordMcpCall({ ipHmac }, { tool, args, clientName, clientVersion, ok, latencyMs })`.
  Only argument names and sizes are kept (`text:412c, fromYear=2010`). `clientName` is the MCP `clientInfo.name`.
- **Events, visits, achievements**: the browser sends them itself to `POST /api/events`. Nothing to wire on the server.

## Wiring the browser

- Mount once in `app/layout.tsx`: `<Suspense fallback={null}><TelemetryRoot /></Suspense>`
  (`import { TelemetryRoot } from '@/lib/telemetry/TelemetryRoot'`). It listens to the event bus (`src/lib/events`),
  batches, records page views, and flushes with `sendBeacon` on `pagehide`.
- Add `...telemetryHeaders()` (`@/lib/telemetry`) to the guard and detector `fetch` calls. It sends `x-visitor` (the
  anonymous id) and `x-musee-optout: 1` when the visitor objected, so the server keeps no text.
- Point-of-input notice (under each textarea), suggested copy: « Vos textes sont conservés 90 jours pour améliorer le
  Gardien et le détecteur, et envoyés à Groq (États-Unis) pour l’analyse. [En savoir plus](/confidentialite) ».
  The opt-out toggle and « Supprimer mes données » live on `/confidentialite`.

## Privacy rules (enforced here, not by callers)

| What | Rule |
| --- | --- |
| Visitor | random UUID made in the browser (`localStorage`), no cookie, no fingerprint |
| Opt-out / `Sec-GPC: 1` | no text stored (hash + numbers only); `/api/events` stores nothing |
| IP | never stored; `HMAC(key_day, IPv4 or IPv6 /64)`, key from the security signing key, rotated daily; erased after 7 days |
| Text | e-mails, phones, IBANs, URL queries replaced; cut at 8 000 characters; set to null after 90 days |
| Rows | deleted after 13 months; rate counters when expired; budgets after 7 days |

The purge runs by itself at most every 6 hours per instance (piggybacking on traffic). A scheduled job can also call
`POST /api/admin/purge` with `Authorization: Bearer $ADMIN_TOKEN`.

## Rate limits and the LLM budget

`getRepository()` plugs the database's `counter` table into the security helpers' `CounterStore`
(`setCounterStore`) when Postgres is used, so the limits, the daily LLM budget and the 429 pause are shared by every
serverless instance. This happens the first time `getRepository()` runs in an instance; to have it from the very
first request, call `getRepository()` in `instrumentation.ts`'s `register()` (Node runtime). `repo.hit(key, windowMs,
limit)` and `repo.spend(key, amount, limit)` are also available directly.

## Storage

| Env | Store |
| --- | --- |
| `DATABASE_URL` or `POSTGRES_URL` | Postgres (pooled URLs fine: `prepare: false`, pool of 3, idle connections closed after 20 s) |
| local dev (no `VERCEL`) | SQLite through `node:sqlite` at `.data/musee.db` (`MUSEE_SQLITE_PATH` to move it) |
| otherwise | memory, per instance (warned once in production) |

`MUSEE_DB=memory|sqlite|postgres` forces a choice. Migrations (`src/server/db/migrations.ts`) are idempotent and run
once per instance under a Postgres advisory lock.

## Admin

`/admin` (404 unless `ADMIN_TOKEN` is set) shows counts, verdict and band distributions and the last 50 inputs, as text.
Export: `GET /api/admin/export?table=visitors|events|guard_turns|detector_runs|mcp_calls|achievements&format=csv|json&limit=1000`
with the token in `Authorization: Bearer …` or the admin session cookie.
