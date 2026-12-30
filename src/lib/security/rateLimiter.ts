import { NextResponse, type NextRequest } from "next/server";

interface BucketEntry {
  timestamps: number[];
}

const buckets = new Map<string, BucketEntry>();

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
  resetAt: number;
}

/**
 * Evaluates a sliding-window rate limit for an arbitrary key (e.g. "login:1.2.3.4").
 */
export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): RateLimitResult {
  const now = Date.now();
  const cutoff = now - windowMs;
  const entry = buckets.get(key) || { timestamps: [] };

  // Prune expired timestamps outside the active window
  entry.timestamps = entry.timestamps.filter((ts) => ts > cutoff);

  if (entry.timestamps.length >= maxRequests) {
    const oldest = entry.timestamps[0] || now;
    const resetAt = oldest + windowMs;
    const retryAfterSeconds = Math.max(1, Math.ceil((resetAt - now) / 1000));
    buckets.set(key, entry);
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds,
      resetAt,
    };
  }

  entry.timestamps.push(now);
  buckets.set(key, entry);

  // Opportunistic map cleanup when buckets grow large
  if (buckets.size > 2000) {
    for (const [k, v] of Array.from(buckets.entries())) {
      if (v.timestamps.every((ts) => ts <= cutoff)) {
        buckets.delete(k);
      }
    }
  }

  const remaining = Math.max(0, maxRequests - entry.timestamps.length);
  const resetAt = (entry.timestamps[0] || now) + windowMs;
  return {
    allowed: true,
    remaining,
    retryAfterSeconds: 0,
    resetAt,
  };
}

/**
 * Clears rate limit buckets (primarily for isolated test verification).
 */
export function resetRateLimit(key?: string): void {
  if (key) {
    buckets.delete(key);
  } else {
    buckets.clear();
  }
}

export function getClientIp(request: NextRequest): string {
  const fwd = request.headers.get("x-forwarded-for");
  if (fwd) {
    return fwd.split(",")[0].trim() || "unknown";
  }
  return request.headers.get("x-real-ip") || "127.0.0.1";
}

/**
 * Enforces per-IP rate limiting on API routes. Returns null if permitted,
 * or a 429 NextResponse if limit exceeded.
 */
export function enforceRateLimit(
  request: NextRequest,
  scope: string,
  maxRequests: number,
  windowMs: number
): NextResponse | null {
  const ip = getClientIp(request);
  const result = checkRateLimit(`${scope}:${ip}`, maxRequests, windowMs);
  if (result.allowed) return null;

  return NextResponse.json(
    {
      success: false,
      error: {
        code: "RATE_LIMIT_EXCEEDED",
        message: `Too many requests. Please wait ${result.retryAfterSeconds} seconds and try again.`,
      },
    },
    {
      status: 429,
      headers: {
        "Retry-After": String(result.retryAfterSeconds),
        "X-RateLimit-Remaining": "0",
      },
    }
  );
}
