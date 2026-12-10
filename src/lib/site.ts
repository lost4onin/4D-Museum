/** Where the museum lives in production (Vercel). */
export const PRODUCTION_URL = 'https://4-d-museum.vercel.app';

function trimTrailingSlashes(s: string): string {
  let end = s.length;
  while (end > 0 && s[end - 1] === '/') end--;
  return s.slice(0, end);
}

/**
 * The site's public origin: `NEXT_PUBLIC_SITE_URL` when set, the Vercel production domain on Vercel, the local dev
 * server in development, and the production URL otherwise (a build outside Vercel still writes absolute URLs).
 */
export function resolveSiteUrl(env: Record<string, string | undefined> = process.env): string {
  const explicit = env.NEXT_PUBLIC_SITE_URL?.trim();
  if (explicit) return trimTrailingSlashes(explicit);
  if (env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return env.NODE_ENV === 'development' ? 'http://localhost:3000' : PRODUCTION_URL;
}

export const SITE_URL = resolveSiteUrl();

/** The MCP endpoint served by `src/app/api/mcp/route.ts`. */
export const MCP_URL = `${SITE_URL}/api/mcp`;

export const SITE_NAME = 'Musée 2046';

/** The server's version, reported to MCP clients and in the discovery card. */
export const MCP_VERSION = '2.0.0';
