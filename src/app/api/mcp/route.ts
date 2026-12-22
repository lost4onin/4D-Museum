import { createMcpHandler } from 'mcp-handler';
import { MCP_INSTRUCTIONS, registerMuseum } from '@/mcp/server';
import { MCP_VERSION } from '@/lib/site';
import { jsonError, tooMany } from '@/server/http';
import { clientKey, createLimiter, crossOriginRejected, installLLMGate, readCapped } from '@/server/security';

/**
 * The museum's MCP server (Streamable HTTP), at /api/mcp: the same data as the site.
 * In front of the handler: browser calls from foreign origins refused (DNS-rebinding and cross-site protection;
 * server-side AI clients send no Origin), a per-client rate limit (IP, IPv6 by /64), a body cap, and no caching.
 * The LLM behind `analyze_text` goes through the same budget gate and deadline as the site.
 */

export const maxDuration = 30;
const MAX_BYTES = 64 * 1024;

installLLMGate();
const limiter = createLimiter({ name: 'mcp', limit: 60, windowMs: 60_000 });

const handler = createMcpHandler(registerMuseum, {
  serverInfo: { name: 'musee-2046', version: MCP_VERSION },
  instructions: MCP_INSTRUCTIONS,
  // The catalogue is static: nothing ever changes, so no client should wait for a "list changed" notification.
  capabilities: { tools: { listChanged: false }, prompts: { listChanged: false }, resources: { listChanged: false } },
});

async function guarded(request: Request): Promise<Response> {
  if (crossOriginRejected(request)) return jsonError('cross-origin');
  const limit = await limiter.check(clientKey(request));
  if (!limit.ok) return tooMany(limit.retryAfterS, 'Trop d’appels d’un coup : réessayez dans une minute.');

  let forwarded = request;
  if (request.method === 'POST') {
    const declared = Number(request.headers.get('content-length'));
    if (Number.isFinite(declared) && declared > MAX_BYTES) return jsonError('too-large');
    let body: string | null;
    try {
      body = await readCapped(request, MAX_BYTES);
    } catch {
      return jsonError('unreadable');
    }
    if (body === null) return jsonError('too-large');
    forwarded = new Request(request.url, { method: 'POST', headers: request.headers, body, signal: request.signal });
  }

  const res = await handler(forwarded);
  const headers = new Headers(res.headers);
  headers.set('Cache-Control', 'no-store');
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
}

export { guarded as GET, guarded as POST, guarded as DELETE };
