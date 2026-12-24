/**
 * GoRido High-Speed Public Feed Micro-Cache
 *
 * Keeps unauthenticated public GET feed responses (`listings`, `drivers`, `intercity`,
 * `shuttles`, `movers`) in process memory for 2.5s so concurrent traffic bursts return
 * in <1ms with zero database overhead, while invalidating immediately on ANY write!
 */

interface CacheEntry<T = any> {
  expiresAt: number;
  value: T;
}

const FEED_MICRO_CACHE = new Map<string, CacheEntry>();
const DEFAULT_TTL_MS = 2500;

export function readPublicFeedCache<T = any>(key: string): T | null {
  const entry = FEED_MICRO_CACHE.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    FEED_MICRO_CACHE.delete(key);
    return null;
  }
  return entry.value as T;
}

export function writePublicFeedCache<T = any>(key: string, value: T, ttlMs = DEFAULT_TTL_MS): void {
  if (FEED_MICRO_CACHE.size > 200) {
    const now = Date.now();
    for (const [k, v] of FEED_MICRO_CACHE.entries()) {
      if (now > v.expiresAt) FEED_MICRO_CACHE.delete(k);
    }
  }
  FEED_MICRO_CACHE.set(key, {
    expiresAt: Date.now() + ttlMs,
    value,
  });
}

export function invalidatePublicFeedCache(prefix?: string): void {
  if (!prefix) {
    FEED_MICRO_CACHE.clear();
    return;
  }
  for (const k of FEED_MICRO_CACHE.keys()) {
    if (k.startsWith(prefix)) {
      FEED_MICRO_CACHE.delete(k);
    }
  }
}

