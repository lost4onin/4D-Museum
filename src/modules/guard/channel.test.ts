import { describe, expect, it } from 'vitest';
import { startGame } from './game';
import { buildTurnPrompt, MCP_ADDENDUM, SYSTEM_PROMPT } from './prompt';
import { analyzeAnswer } from './signals';
import { judgeSystemPrompt } from './turn';
import { verify } from '@/server/security';

describe('the MCP channel', () => {
  it('rides in the signed token, and only when asked', () => {
    const mcp = startGame({ channel: 'mcp' });
    const web = startGame();
    expect(verify<{ c?: string }>('guard-turn/v2', mcp.token).ok && (verify<{ c?: string }>('guard-turn/v2', mcp.token) as { data: { c?: string } }).data.c).toBe('mcp');
    expect((verify<{ c?: string }>('guard-turn/v2', web.token) as { data: { c?: string } }).data.c).toBeUndefined();
  });

  it('adds its paragraph to the judge’s prompt for MCP only', () => {
    expect(judgeSystemPrompt()).toContain(SYSTEM_PROMPT);
    expect(judgeSystemPrompt()).not.toContain('CANAL MCP');
    expect(judgeSystemPrompt('mcp')).toContain(MCP_ADDENDUM);
  });

  it('tells the turn prompt the channel', () => {
    const base = { history: [{ role: 'guard' as const, text: 'Q ?' }, { role: 'visitor' as const, text: 'r' }], hitsPerAnswer: [[]], next: undefined, wantClosings: false };
    expect(JSON.parse(buildTurnPrompt({ ...base, channel: 'mcp' })).canal).toBe('mcp');
    expect(JSON.parse(buildTurnPrompt(base)).canal).toBeUndefined();
  });

  it('does not hold the missing measurements against an MCP visitor', () => {
    expect(analyzeAnswer('café froid', undefined).some((h) => h.id === 'no-keys')).toBe(true);
    expect(analyzeAnswer('café froid', undefined, undefined, [], false).some((h) => h.id === 'no-keys')).toBe(false);
  });
});
