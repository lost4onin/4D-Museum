/**
 * A fixed-window, in-memory rate limiter (per server instance). Kept for synchronous callers (MCP tools); the API
 * routes use the store-backed sliding limiter in `src/server/security/limits.ts`.
 */
export interface RateLimiter {
  /** Records one request for `key`; false when the key is over its limit for the current window. */
  hit(key: string, now?: number): boolean;
}

export function createRateLimiter({ limit, windowMs }: { limit: number; windowMs: number }): RateLimiter {
  const windows = new Map<string, { start: number; count: number }>();
  return {
    hit(key, now = Date.now()) {
      const w = windows.get(key);
      if (!w || now - w.start >= windowMs) {
        if (!w && windows.size >= 5000) {
          // Drop expired windows, then the oldest ones: never everyone's window at once.
          for (const [k, old] of windows) if (now - old.start >= windowMs) windows.delete(k);
          for (const k of windows.keys()) {
            if (windows.size < 5000) break;
            windows.delete(k);
          }
        }
        windows.set(key, { start: now, count: 1 });
        return true;
      }
      w.count += 1;
      return w.count <= limit;
    },
  };
}
