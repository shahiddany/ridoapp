/**
 * GoRido Sliding-Window Rate Limiter & Client IP Extractor
 * Protects auth, OTP, upload, and mutation endpoints against brute-force and abuse.
 */

import { NextRequest, NextResponse } from 'next/server';

interface RateLimitBucket {
  timestamps: number[];
}

const globalForRateLimit = globalThis as unknown as {
  __safarpkRateLimitMap?: Map<string, RateLimitBucket>;
  __safarpkRateLimitLastPrune?: number;
};

function getRateLimitMap(): Map<string, RateLimitBucket> {
  if (!globalForRateLimit.__safarpkRateLimitMap) {
    globalForRateLimit.__safarpkRateLimitMap = new Map<string, RateLimitBucket>();
    globalForRateLimit.__safarpkRateLimitLastPrune = Date.now();
  }
  return globalForRateLimit.__safarpkRateLimitMap;
}

const IP_REGEX = /^[0-9a-fA-F.:]{3,45}$/;

/**
 * Extracts and validates the client IP address from request headers.
 * Rejects malformed or injected non-IP header values.
 */
export function getClientIp(req: NextRequest): string {
  const candidates = [
    req.headers.get('x-vercel-forwarded-for')?.split(',')[0],
    req.headers.get('x-real-ip'),
    req.headers.get('x-forwarded-for')?.split(',')[0],
    req.headers.get('cf-connecting-ip'),
    req.headers.get('true-client-ip'),
  ];

  for (const raw of candidates) {
    if (!raw) continue;
    const trimmed = raw.trim();
    if (trimmed && trimmed !== 'unknown' && IP_REGEX.test(trimmed)) {
      return trimmed;
    }
  }

  return '127.0.0.1';
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSec: number;
}

/**
 * Sliding-window rate limit check.
 * @param key Unique bucket key (e.g., `login:${ip}:${email}`)
 * @param limit Max requests allowed within `windowMs`
 * @param windowMs Window duration in milliseconds
 */
export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number
): RateLimitResult {
  const store = getRateLimitMap();
  const now = Date.now();
  const cutoff = now - windowMs;

  // Periodic pruning every 60s to prevent unbounded memory growth
  const lastPrune = globalForRateLimit.__safarpkRateLimitLastPrune ?? 0;
  if (now - lastPrune > 60_000 || store.size > 5000) {
    globalForRateLimit.__safarpkRateLimitLastPrune = now;
    store.forEach((b, k) => {
      b.timestamps = b.timestamps.filter((ts: number) => ts > now - 3_600_000);
      if (b.timestamps.length === 0) {
        store.delete(k);
      }
    });
  }

  const bucket = store.get(key) ?? { timestamps: [] };
  bucket.timestamps = bucket.timestamps.filter((ts) => ts > cutoff);

  if (bucket.timestamps.length >= limit) {
    const oldest = bucket.timestamps[0] ?? now;
    const retryAfterMs = Math.max(1000, oldest + windowMs - now);
    store.set(key, bucket);
    return {
      allowed: false,
      remaining: 0,
      retryAfterSec: Math.ceil(retryAfterMs / 1000),
    };
  }

  bucket.timestamps.push(now);
  store.set(key, bucket);

  return {
    allowed: true,
    remaining: Math.max(0, limit - bucket.timestamps.length),
    retryAfterSec: 0,
  };
}

/**
 * Standard 429 Too Many Requests JSON response with Retry-After and no-store headers.
 */
export function rateLimitExceededResponse(
  retryAfterSec: number,
  message = 'Too many requests. Please slow down and try again shortly.'
): NextResponse {
  return NextResponse.json(
    {
      success: false,
      error: message,
      code: 'RATE_LIMIT_EXCEEDED',
      retryAfterSeconds: retryAfterSec,
    },
    {
      status: 429,
      headers: {
        'Retry-After': String(Math.max(1, retryAfterSec)),
        'Cache-Control': 'no-store, max-age=0',
        Pragma: 'no-cache',
      },
    }
  );
}
