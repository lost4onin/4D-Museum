import { describe, expect, it } from 'vitest';
import { claudeCodeCommand, codexCommand, commandClients, cursorLink, geminiCommand, lmStudioLink, oneClickClients, stepClients, vscodeLink, zedSnippet } from './clients';

const URL_ = 'https://example.test/api/mcp';
const decodeB64 = (link: string) => JSON.parse(atob(decodeURIComponent(new URL(link).searchParams.get('config') ?? '')));

describe('MCP client set-up', () => {
  it('builds the Cursor and LM Studio links with a base64 config', () => {
    expect(cursorLink(URL_)).toMatch(/^cursor:\/\/anysphere\.cursor-deeplink\/mcp\/install\?name=musee-2046&config=/);
    expect(decodeB64(cursorLink(URL_))).toEqual({ url: URL_ });
    expect(lmStudioLink(URL_)).toMatch(/^lmstudio:\/\/add_mcp\?name=musee-2046&config=/);
    expect(decodeB64(lmStudioLink(URL_))).toEqual({ url: URL_ });
  });

  it('builds VS Code and Insiders links with URL-encoded JSON', () => {
    const stable = vscodeLink(URL_);
    expect(stable.startsWith('vscode:mcp/install?')).toBe(true);
    expect(JSON.parse(decodeURIComponent(stable.split('?')[1]))).toEqual({ name: 'musee-2046', type: 'http', url: URL_ });
    expect(vscodeLink(URL_, true).startsWith('vscode-insiders:mcp/install?')).toBe(true);
  });

  it('gives one command per CLI', () => {
    expect(claudeCodeCommand(URL_)).toBe(`claude mcp add --transport http musee-2046 ${URL_}`);
    expect(codexCommand(URL_)).toBe(`codex mcp add musee-2046 --url ${URL_}`);
    expect(geminiCommand(URL_)).toBe(`gemini mcp add --transport http musee-2046 ${URL_}`);
  });

  it('lists every client with a documentation link, all pointing at the URL', () => {
    const all = [...oneClickClients(URL_), ...commandClients(URL_), ...stepClients(URL_)];
    expect(all.map((c) => c.id)).toEqual(['cursor', 'vscode', 'vscode-insiders', 'lmstudio', 'claude-code', 'codex', 'gemini', 'claude', 'chatgpt', 'le-chat', 'zed']);
    for (const c of all) expect(c.doc).toMatch(/^https:\/\//);
    expect(JSON.parse(zedSnippet(URL_)).context_servers['musee-2046'].url).toBe(URL_);
    expect(stepClients(URL_).every((s) => s.steps.length > 0)).toBe(true);
  });
});
