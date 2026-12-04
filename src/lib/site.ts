/** The site's public origin: the Vercel production domain, or the local dev server. */
export const SITE_URL = process.env.VERCEL_PROJECT_PRODUCTION_URL
  ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  : 'http://localhost:3000';

/** The MCP endpoint served by `src/app/api/mcp/route.ts`. */
export const MCP_URL = `${SITE_URL}/api/mcp`;
