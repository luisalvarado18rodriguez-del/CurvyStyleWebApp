import { randomUUID } from "node:crypto";
import { configServer } from "../../config";
import { generateToken } from "../../core/jwt";
import type { CacheClient } from "../../core/redis";
import { sessionCacheKey } from "../../core/session";

// Marks a fresh session as active in the cache so no database row is needed.
export async function cachedBearer(
  cache: CacheClient,
  role: "admin" | "seller",
  claims: Record<string, unknown> = {},
): Promise<Record<string, string>> {
  const sid = randomUUID();
  await cache.set(sessionCacheKey(sid), "1");
  const token = await generateToken(
    { id: 1, role, sid, ...claims },
    configServer.auth.jwtSecret,
  );
  return { Authorization: `Bearer ${token}` };
}
