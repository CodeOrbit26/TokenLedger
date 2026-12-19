import { getSupabaseServerClient } from "@/lib/db/supabase-server";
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
): { remaining: number; resetAtMs: number; mode: "in_memory" } {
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
    mode: "in_memory",
  };
}

/**
 * Atomic Postgres-backed sliding/fixed window rate limiter via `check_and_increment_rate_limit`
 * when Supabase is configured, falling back safely to process-local memory in dev/offline runs.
 */
export async function checkRateLimitAsync(
  identifier: string,
  policy: RateLimitPolicy,
): Promise<{
  remaining: number;
  resetAtMs: number;
  mode: "postgres_rpc" | "in_memory";
}> {
  const supabase = getSupabaseServerClient();
  if (supabase) {
    try {
      const { data, error } = await supabase.rpc(
        "check_and_increment_rate_limit",
        {
          p_bucket_key: `${policy.keyPrefix}:${identifier}`,
          p_limit: policy.limit,
          p_window_seconds: Math.max(1, Math.round(policy.windowMs / 1000)),
        },
      );

      if (!error && Array.isArray(data) && data[0]) {
        const row = data[0] as {
          allowed: boolean;
          remaining: number;
          retry_after_seconds: number;
        };
        if (!row.allowed) {
          throw new RateLimitError(
            `Too many requests. Please try again in ${row.retry_after_seconds}s.`,
            Math.max(1, row.retry_after_seconds),
          );
        }
        return {
          remaining: row.remaining,
          resetAtMs: Date.now() + policy.windowMs,
          mode: "postgres_rpc",
        };
      }
    } catch (err) {
      if (err instanceof RateLimitError) throw err;
    }
  }

  return checkRateLimit(identifier, policy);
}

export function resetRateLimitsForTests(): void {
  buckets.clear();
}
