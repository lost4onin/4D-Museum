import { mcpCard } from '@/lib/seo/mcpCard';
import { SITE_URL } from '@/lib/site';

/** `/.well-known/mcp.json`: the MCP server card (name, endpoint, transport, no auth, tools). */
export function GET() {
  return Response.json(mcpCard(SITE_URL), { headers: { 'Cache-Control': 'public, max-age=3600, s-maxage=3600', 'Access-Control-Allow-Origin': '*' } });
}
