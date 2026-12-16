import { RateLimitError } from "@/lib/errors";

interface RateBucket {
  timestamps: number[];
}

const buckets = new Map<string, RateBucket>();

export interface RateLimitPolicy {
  readonly keyPrefix: string;
  readonly limit: number;
  readonly windowMs: number;
}

export function checkRateLimit(
  identifier: string,
  policy: RateLimitPolicy,
  nowMs: number = Date.now(),
): { remaining: number; resetAtMs: number } {
  const bucketKey = `${policy.keyPrefix}:${identifier}`;
  const cutoff = nowMs - policy.windowMs;
  const existing = buckets.get(bucketKey);
  const recent = existing
    ? existing.timestamps.filter((ts) => ts > cutoff)
    : [];

  if (recent.length >= policy.limit) {
    const oldest = recent[0] ?? nowMs;
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((oldest + policy.windowMs - nowMs) / 1000),
    );
    throw new RateLimitError(
      `Too many requests. Please try again in ${retryAfterSeconds}s or use the manual workload form.`,
      retryAfterSeconds,
    );
  }

  recent.push(nowMs);
  buckets.set(bucketKey, { timestamps: recent });

  // Opportunistic sweep to keep in-memory map bounded.
  if (buckets.size > 2000) {
    for (const [k, b] of buckets.entries()) {
      if (b.timestamps.every((ts) => ts <= cutoff)) {
        buckets.delete(k);
      }
    }
  }

  return {
    remaining: Math.max(0, policy.limit - recent.length),
    resetAtMs: nowMs + policy.windowMs,
  };
}

export function resetRateLimitsForTests(): void {
  buckets.clear();
}
