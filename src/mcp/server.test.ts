import type { McpServer } from '@modelcontextprotocol/server';
import { describe, expect, it, vi } from 'vitest';
import { registerMuseumTools } from './server';

type Tool = { config: { title: string; description: string; annotations?: { readOnlyHint?: boolean } }; handler: (args: unknown) => Promise<{ content: { text: string }[] }> };

function register() {
  const tools = new Map<string, Tool>();
  const server = { registerTool: vi.fn((name: string, config: Tool['config'], handler: Tool['handler']) => tools.set(name, { config, handler })) };
  registerMuseumTools(server as unknown as McpServer);
  return tools;
}

describe('MCP server', () => {
  it('registers the three museum tools, read-only, with bilingual descriptions', () => {
    const tools = register();
    expect([...tools.keys()]).toEqual(['list_exhibits', 'get_exhibit', 'analyze_text']);
    for (const t of tools.values()) {
      expect(t.config.annotations?.readOnlyHint).toBe(true);
      expect(t.config.title).toContain(' / ');
    }
  });

  it('wires each tool to its handler', async () => {
    const tools = register();
    const list = JSON.parse((await tools.get('list_exhibits')?.handler({}))?.content[0].text ?? '{}');
    expect(list.count).toBeGreaterThan(0);
    const one = JSON.parse((await tools.get('get_exhibit')?.handler({ id: list.exhibits[0].id }))?.content[0].text ?? '{}');
    expect(one.id).toBe(list.exhibits[0].id);
  });
});
