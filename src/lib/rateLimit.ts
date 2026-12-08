/**
 * A fixed-window, in-memory rate limiter (per server instance). Kept for synchronous callers (MCP tools); the API
 * routes use the store-backed sliding limiter in `src/server/security/limits.ts`.
 */
export interface RateLimiter {
  /** Records one request for `key`; false when the key is over its limit for the current window. */
  hit(key: string, now?: number): boolean;
}

const MAX_KEYS = 5000;

/** Drops expired windows, then the oldest ones: never everyone's window at once. */
function evict(windows: Map<string, { start: number; count: number }>, now: number, windowMs: number) {
  for (const [k, old] of windows) if (now - old.start >= windowMs) windows.delete(k);
  for (const k of windows.keys()) {
    if (windows.size < MAX_KEYS) break;
    windows.delete(k);
  }
}

export function createRateLimiter({ limit, windowMs }: { limit: number; windowMs: number }): RateLimiter {
  const windows = new Map<string, { start: number; count: number }>();
  return {
    hit(key, now = Date.now()) {
      const w = windows.get(key);
      if (!w || now - w.start >= windowMs) {
        if (!w && windows.size >= MAX_KEYS) evict(windows, now, windowMs);
        windows.set(key, { start: now, count: 1 });
        return true;
      }
      w.count += 1;
      return w.count <= limit;
    },
  };
}
