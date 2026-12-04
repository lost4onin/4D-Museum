/** A fixed-window, in-memory rate limiter (per server instance), enough to protect the free LLM tier. */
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
        if (windows.size > 5000) windows.clear();
        windows.set(key, { start: now, count: 1 });
        return true;
      }
      w.count += 1;
      return w.count <= limit;
    },
  };
}
