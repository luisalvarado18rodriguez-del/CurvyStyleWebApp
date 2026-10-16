import { createHash } from "node:crypto";
import { withCacheFallback, type CacheClient } from "./redis";

export type RateLimitResult =
  { allowed: true } | { allowed: false; retryAfter: number };

const MAX_ATTEMPTS = 10;
const WINDOW_SECONDS = 15 * 60;

// Fixed window: the key carries the window index, so it expires with it.
export async function hitRateLimit(
  cache: CacheClient,
  scope: string,
  identity: string,
  nowMs: number = Date.now(),
): Promise<RateLimitResult> {
  const windowMs = WINDOW_SECONDS * 1000;
  const windowIndex = Math.floor(nowMs / windowMs);
  const digest = createHash("sha256").update(identity).digest("hex");
  const key = `cs:ratelimit:${scope}:${windowIndex}:${digest}`;
  const count = await withCacheFallback(
    () => cache.incr(key, WINDOW_SECONDS),
    () => {
      console.warn(
        `[RateLimit] Redis no disponible; se omite el límite de ${scope}`,
      );
      return 0;
    },
  );
  if (count <= MAX_ATTEMPTS) return { allowed: true };
  const retryAfter = Math.ceil(((windowIndex + 1) * windowMs - nowMs) / 1000);
  return { allowed: false, retryAfter };
}
