import { createMcpHandler } from 'mcp-handler';
import { registerMuseumTools } from '@/mcp/server';

/** The museum's MCP server (Streamable HTTP), at /api/mcp: the same data as the site. */
const handler = createMcpHandler(registerMuseumTools, {
  serverInfo: { name: 'musee-2046', version: '0.1.0' },
});

export { handler as GET, handler as POST, handler as DELETE };
