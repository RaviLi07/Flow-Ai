interface RateEntry {
  count: number;
  resetAt: number;
}

const store = new Map<string, RateEntry>();

export function checkRateLimit(
  key: string,
  maxRequests = Number(process.env.RATE_LIMIT_MAX_REQUESTS || 120),
  windowMs = Number(process.env.RATE_LIMIT_WINDOW_MS || 60_000)
): { allowed: boolean; remaining: number; resetAt: number } {
  const now = Date.now();
  const current = store.get(key);

  if (!current || current.resetAt <= now) {
    const next: RateEntry = { count: 1, resetAt: now + windowMs };
    store.set(key, next);
    return { allowed: true, remaining: Math.max(0, maxRequests - 1), resetAt: next.resetAt };
  }

  current.count += 1;
  store.set(key, current);
  const allowed = current.count <= maxRequests;
  return {
    allowed,
    remaining: Math.max(0, maxRequests - current.count),
    resetAt: current.resetAt,
  };
}

export function resetRateLimiter(): void {
  store.clear();
}
