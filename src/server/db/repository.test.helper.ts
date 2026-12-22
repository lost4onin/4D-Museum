import { describe, expect, it } from 'vitest';
import { DAY_MS, type Repository } from './types';

/**
 * The behaviour every adapter must share, run against each one by its own test file
 * (memory, SQLite, and Postgres through a SQL-executing fake).
 */

const V1 = '11111111-1111-4111-8111-111111111111';
const V2 = '22222222-2222-4222-8222-222222222222';
const T0 = Date.UTC(2026, 11, 8, 12);

export function repositoryContract(name: string, make: () => Promise<Repository> | Repository) {
  describe(`${name} repository`, () => {
    it('records visits, events, turns, runs, calls and unlocks, and sums them up', async () => {
      const repo = await make();
      await repo.recordVisit({ visitorId: V1, optedOut: false, locale: 'fr-FR', isMobile: false, ipHmac: 'aa', at: T0 });
      await repo.recordVisit({ visitorId: V1, optedOut: false, at: T0 + 1000 });
      await repo.recordVisit({ visitorId: V2, optedOut: true, at: T0 });
      await repo.recordEvents([]);
      await repo.recordEvents([
        { visitorId: V1, type: 'museum.entered', at: T0 },
        { visitorId: V1, type: 'exhibit.opened', path: '/', data: { id: '2015-odd-climat', future: false }, at: T0 + 1 },
        { visitorId: V2, type: 'exhibit.opened', at: T0 + 2 },
      ]);
      await repo.recordGuardTurn({
        visitorId: V1,
        gameId: 'g1',
        n: 1,
        answer: 'Je suis humain, promis.',
        answerSha256: 'h1',
        signals: { pastes: 0 },
        scores: { signal: 40, llm: 30, total: 35 },
        optedOut: false,
        at: T0 + 3,
      });
      await repo.recordGuardTurn({
        visitorId: V1,
        gameId: 'g1',
        n: 2,
        answer: null,
        answerSha256: 'h2',
        verdict: 'human',
        confidence: 80,
        model: 'm',
        latencyMs: 120,
        optedOut: true,
        at: T0 + 4,
      });
      await repo.recordDetectorRun({
        visitorId: V2,
        source: 'web',
        text: 'La Lune est en fromage.',
        textSha256: 'd1',
        textLength: 23,
        score: 12,
        band: 'trompeur',
        confidence: 0.7,
        llmUsed: true,
        summary: { claims: 1 },
        optedOut: false,
        ipHmac: 'bb',
        at: T0 + 5,
      });
      await repo.recordMcpCall({ tool: 'list_exhibits', argsSummary: 'fromYear=2010', clientName: 'test', ok: true, at: T0 + 6 });
      await repo.recordAchievement({ visitorId: V1, achievementId: 'first-step', at: T0 });
      await repo.recordAchievement({ visitorId: V1, achievementId: 'first-step', at: T0 + 9 });

      const summary = await repo.summary();
      expect(summary.kind).toBe(repo.kind);
      expect(summary.counts).toEqual({
        visitors: 2,
        events: 3,
        guardTurns: 2,
        guardGames: 1,
        detectorRuns: 1,
        mcpCalls: 1,
        achievements: 1,
      });
      expect(summary.verdicts).toEqual([{ key: 'human', count: 1 }]);
      expect(summary.bands).toEqual([{ key: 'trompeur', count: 1 }]);
      expect(summary.eventTypes[0]).toEqual({ key: 'exhibit.opened', count: 2 });
      expect(summary.mcpTools).toEqual([{ key: 'list_exhibits', count: 1 }]);
      expect(summary.achievements).toEqual([{ key: 'first-step', count: 1 }]);

      const inputs = await repo.recentInputs(50);
      expect(inputs.map((i) => i.kind)).toEqual(['detector', 'guard']);
      expect(inputs[0]).toMatchObject({ text: 'La Lune est en fromage.', detail: 'trompeur 12', visitorId: V2 });
      expect(inputs[1]).toMatchObject({ text: 'Je suis humain, promis.', detail: 'réponse 1' });
      expect(await repo.recentInputs(1)).toHaveLength(1);

      const visitors = await repo.exportRows('visitors', 10);
      expect(visitors).toHaveLength(2);
      const events = await repo.exportRows('events', 2);
      expect(events).toHaveLength(2);
      for (const table of ['guard_turns', 'detector_runs', 'mcp_calls', 'achievements'] as const) {
        expect((await repo.exportRows(table, 100)).length).toBeGreaterThan(0);
      }
      await repo.close();
    });

    it('purges old text, old IP hashes and expired rows', async () => {
      const repo = await make();
      const old = T0 - 100 * DAY_MS;
      await repo.recordVisit({ visitorId: V1, optedOut: false, ipHmac: 'aa', at: T0 - 10 * DAY_MS });
      await repo.recordGuardTurn({ visitorId: V1, gameId: 'g', n: 1, answer: 'vieux', answerSha256: 'x', optedOut: false, ipHmac: 'aa', at: old });
      await repo.recordGuardTurn({ visitorId: V1, gameId: 'g', n: 2, answer: 'récent', answerSha256: 'y', optedOut: false, at: T0 });
      await repo.recordDetectorRun({
        visitorId: V1,
        source: 'mcp',
        text: 'ancien texte',
        textSha256: 'z',
        textLength: 12,
        score: null,
        band: null,
        confidence: null,
        llmUsed: false,
        optedOut: false,
        ipHmac: 'cc',
        at: old,
      });
      await repo.recordMcpCall({ tool: 't', argsSummary: null, clientName: null, ok: false, ipHmac: 'dd', at: T0 - 8 * DAY_MS });
      await repo.recordMcpCall({ tool: 't', argsSummary: null, clientName: null, ok: true, at: T0 - 400 * DAY_MS });
      await repo.hit('k', 1000, 5, T0 - 5000);
      await repo.counterIncr('c', 1, 1000, T0 - 5000);
      await repo.spend('llm', 10, 100, T0 - 30 * DAY_MS);

      const report = await repo.purge(T0);
      expect(report.texts).toBe(2);
      expect(report.ipHashes).toBe(4);
      expect(report.rows).toBe(4); // one MCP call, one rate counter, one shared counter, one budget day

      const inputs = await repo.recentInputs(10);
      expect(inputs.map((i) => i.text)).toEqual(['récent']);
      expect((await repo.summary()).counts.mcpCalls).toBe(1);
      expect(await repo.purge(T0)).toEqual({ texts: 0, ipHashes: 0, rows: 0 });
      await repo.close();
    });

    it('forgets everything linked to one visitor', async () => {
      const repo = await make();
      await repo.recordVisit({ visitorId: V1, optedOut: false, at: T0 });
      await repo.recordVisit({ visitorId: V2, optedOut: false, at: T0 });
      await repo.recordEvents([
        { visitorId: V1, type: 'a.b', at: T0 },
        { visitorId: V2, type: 'a.b', at: T0 },
      ]);
      await repo.recordGuardTurn({ visitorId: V1, gameId: null, n: 1, answer: 'x', answerSha256: 'x', optedOut: false, at: T0 });
      await repo.recordAchievement({ visitorId: V1, achievementId: 'a', at: T0 });
      expect(await repo.forgetVisitor(V1)).toBe(4);
      const summary = await repo.summary();
      expect(summary.counts.visitors).toBe(1);
      expect(summary.counts.events).toBe(1);
      expect(summary.counts.guardTurns).toBe(0);
      expect(await repo.forgetVisitor(V1)).toBe(0);
      await repo.close();
    });

    it('keeps the guestbook: pending until approved, newest first, visitor hash erased after 7 days', async () => {
      const repo = await make();
      const a = await repo.addGuestbookEntry({ name: 'Ada', message: 'Bravo.', verdict: 'human', origin: 'human', visitorHash: 'h1', at: T0 });
      const b = await repo.addGuestbookEntry({ name: 'Claude', message: 'Salut.', verdict: 'machine', origin: 'mcp', at: T0 + 10 });
      expect(a).toMatchObject({ name: 'Ada', status: 'pending', origin: 'human', createdAt: T0 });
      expect(a).not.toHaveProperty('visitorHash');
      expect(await repo.listGuestbook({ status: 'approved', limit: 10 })).toEqual([]);
      expect((await repo.listGuestbook({ status: 'all', limit: 10 })).map((e) => e.name)).toEqual(['Claude', 'Ada']);
      expect(await repo.setGuestbookStatus(a.id, 'approved')).toBe(true);
      expect(await repo.setGuestbookStatus(b.id, 'rejected')).toBe(true);
      expect(await repo.setGuestbookStatus('absent', 'approved')).toBe(false);
      const open = await repo.listGuestbook({ status: 'approved', limit: 10 });
      expect(open).toHaveLength(1);
      expect(open[0]).toMatchObject({ id: a.id, status: 'approved', verdict: 'human' });
      expect(await repo.listGuestbook({ status: 'all', limit: 1 })).toHaveLength(1);
      const report = await repo.purge(T0 + 8 * DAY_MS);
      expect(report.ipHashes).toBe(1);
      expect(await repo.listGuestbook({ status: 'all', limit: 10 })).toHaveLength(2);
    });

    it('counts hits in fixed windows', async () => {
      const repo = await make();
      const now = 10_500;
      expect(await repo.hit('ip', 1000, 2, now)).toEqual({ ok: true, count: 1, resetAt: 11_000 });
      expect((await repo.hit('ip', 1000, 2, now + 100)).ok).toBe(true);
      expect(await repo.hit('ip', 1000, 2, now + 200)).toEqual({ ok: false, count: 3, resetAt: 11_000 });
      expect(await repo.hit('ip', 1000, 2, now + 600)).toEqual({ ok: true, count: 1, resetAt: 12_000 });
      expect((await repo.hit('other', 1000, 2, now)).count).toBe(1);
      await repo.close();
    });

    it('keeps a daily budget per key', async () => {
      const repo = await make();
      expect(await repo.spend('llm', 40, 100, T0)).toEqual({ ok: true, used: 40, limit: 100 });
      expect(await repo.spend('llm', 70, 100, T0 + 1000)).toEqual({ ok: false, used: 110, limit: 100 });
      expect((await repo.spend('llm', 5, 100, T0 + DAY_MS)).used).toBe(5);
      expect((await repo.spend('other', 0, 100, T0)).used).toBe(0);
      await repo.close();
    });

    it('implements expiring counters for the security limits', async () => {
      const repo = await make();
      expect(await repo.counterGet('c', 0)).toBe(0);
      expect(await repo.counterIncr('c', 2, 1000, 0)).toBe(2);
      expect(await repo.counterIncr('c', 3, 1000, 500)).toBe(5);
      expect(await repo.counterGet('c', 999)).toBe(5);
      expect(await repo.counterGet('c', 1000)).toBe(0);
      expect(await repo.counterIncr('c', 1, 1000, 1000)).toBe(1);
      expect(await repo.counterMax('m', 10, 1000, 0)).toBe(10);
      expect(await repo.counterMax('m', 4, 1000, 10)).toBe(10);
      expect(await repo.counterMax('m', 20, 1000, 20)).toBe(20);
      expect(await repo.counterMax('m', 3, 1000, 5000)).toBe(3);
      await repo.close();
    });
  });
}
