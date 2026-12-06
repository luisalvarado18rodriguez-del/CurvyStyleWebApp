import { createHash } from "node:crypto";
import { InMemoryCache, withCacheFallback, type CacheClient } from "./redis";

export type RateLimitResult =
  { allowed: true } | { allowed: false; retryAfter: number };
export type RateLimitRule = { max: number; windowSeconds: number };

export const LOGIN_PER_ACCOUNT: RateLimitRule = {
  max: 10,
  windowSeconds: 15 * 60,
};
// One IP rotating emails is limited too, so it cannot burn CPU on hashes.
export const LOGIN_PER_IP: RateLimitRule = { max: 30, windowSeconds: 15 * 60 };

// When Redis is down the limits keep working per process instead of being
// skipped; the first failure is logged so the outage is noticed.
const fallbackCache = new InMemoryCache();
let warnedAt = 0;
function warnOnce(scope: string) {
  const now = Date.now();
  if (now - warnedAt < 60_000) return;
  warnedAt = now;
  console.error(
    `[RateLimit] Redis no disponible; límite de ${scope} en memoria local`,
  );
}

// Fixed window: the key carries the window index, so it expires with it.
export async function hitRateLimit(
  cache: CacheClient,
  scope: string,
  identity: string,
  rule: RateLimitRule = LOGIN_PER_ACCOUNT,
  nowMs: number = Date.now(),
): Promise<RateLimitResult> {
  const windowMs = rule.windowSeconds * 1000;
  const windowIndex = Math.floor(nowMs / windowMs);
  const digest = createHash("sha256").update(identity).digest("hex");
  const key = `cs:ratelimit:${scope}:${windowIndex}:${digest}`;
  const count = await withCacheFallback(
    () => cache.incr(key, rule.windowSeconds),
    () => {
      warnOnce(scope);
      return fallbackCache.incr(key, rule.windowSeconds);
    },
  );
  if (count <= rule.max) return { allowed: true };
  const retryAfter = Math.ceil(((windowIndex + 1) * windowMs - nowMs) / 1000);
  return { allowed: false, retryAfter };
}

export function tooManyRequests(retryAfter: number): Response {
  return new Response(
    JSON.stringify({
      message: "Demasiados intentos. Intente nuevamente más tarde.",
    }),
    {
      status: 429,
      headers: {
        "Content-Type": "application/json",
        "Retry-After": String(retryAfter),
      },
    },
  );
}
