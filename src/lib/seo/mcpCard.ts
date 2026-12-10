import { MCP_TOOLS } from '@/mcp/meta';
import { MCP_VERSION, PRODUCTION_URL, SITE_NAME } from '@/lib/site';

/** `/.well-known/mcp.json`: a server card for agents that discover MCP servers from a site. */
export function mcpCard(base: string = PRODUCTION_URL) {
  return {
    name: 'musee-2046',
    title: `${SITE_NAME}`,
    version: MCP_VERSION,
    description:
      'Serveur MCP du Musée 2046 : parcourir les œuvres (2006–2046) et leurs cartels, passer un texte au détecteur de vérité et affronter le Gardien. Les œuvres après 2026 sont imaginées. / MCP server of the Musée 2046: browse the works (2006–2046) and their labels, run a text through the truth detector, and face the guard (“To IA or not to BE”). Works after 2026 are imagined.',
    endpoint: `${base}/api/mcp`,
    transport: 'streamable-http',
    authentication: { required: false },
    documentation: `${base}/mcp`,
    llms: `${base}/llms.txt`,
    tools: MCP_TOOLS.map((t) => ({ name: t.name, description: t.en })),
  };
}
