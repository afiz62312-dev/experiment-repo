import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import { env } from "@/lib/env";

const redis =
  env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN
    ? new Redis({
        url: env.UPSTASH_REDIS_REST_URL,
        token: env.UPSTASH_REDIS_REST_TOKEN
      })
    : null;

const memoryHits = new Map<string, { count: number; resetAt: number }>();

export const authRateLimit = redis
  ? new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(10, "1 m"),
      analytics: true,
      prefix: "ratelimit:auth"
    })
  : null;

export async function checkAuthRateLimit(key: string) {
  if (authRateLimit) {
    return authRateLimit.limit(key);
  }

  const now = Date.now();
  const hit = memoryHits.get(key);

  if (!hit || hit.resetAt < now) {
    memoryHits.set(key, { count: 1, resetAt: now + 60_000 });
    return { success: true, limit: 10, remaining: 9, reset: now + 60_000 };
  }

  hit.count += 1;
  return {
    success: hit.count <= 10,
    limit: 10,
    remaining: Math.max(0, 10 - hit.count),
    reset: hit.resetAt
  };
}
