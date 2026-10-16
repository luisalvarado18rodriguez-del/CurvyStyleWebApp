import { RedisClient } from "bun";
import { configServer } from "../config";
export interface CacheClient {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, ttlSeconds?: number): Promise<void>;
  del(key: string): Promise<void>;
  incr(key: string, ttlSeconds?: number): Promise<number>;
}
export class CacheUnavailableError extends Error {
  constructor(cause?: unknown) {
    super("Redis no disponible", { cause });
  }
}
type RedisCommands = Pick<RedisClient, keyof CacheClient | "expire" | "close">;
type RedisFactory = (url: string) => RedisCommands;
const defaultFactory: RedisFactory = (url) =>
  new RedisClient(url, { connectionTimeout: 1000, maxRetries: 0 });
function validTtl(seconds?: number): void {
  if (seconds !== undefined && (!Number.isInteger(seconds) || seconds <= 0))
    throw new RangeError("El TTL debe ser un número entero positivo");
}
async function bounded<T>(operation: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error("Tiempo agotado")), 1500);
    });
    return await Promise.race([operation, timeout]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}
export function createRedisCache(
  url: string,
  makeClient: RedisFactory = defaultFactory,
): CacheClient & { close(): void } {
  let client: RedisCommands | undefined;
  const close = () => {
    client?.close();
    client = undefined;
  };
  async function run<T>(
    operation: (active: RedisCommands) => Promise<T>,
  ): Promise<T> {
    try {
      if (!url) throw new CacheUnavailableError();
      return await bounded(operation((client ??= makeClient(url))));
    } catch (error: unknown) {
      close();
      throw new CacheUnavailableError(error);
    }
  }
  return {
    get: (key) => run((active) => active.get(key)),
    set: async (key, value, ttlSeconds) => {
      validTtl(ttlSeconds);
      await run((active) =>
        ttlSeconds === undefined
          ? active.set(key, value)
          : active.set(key, value, "EX", ttlSeconds),
      );
    },
    del: async (key) => {
      await run((active) => active.del(key));
    },
    incr: (key, ttlSeconds) => {
      validTtl(ttlSeconds);
      return run(async (active) => {
        const count = await active.incr(key);
        if (count === 1 && ttlSeconds !== undefined)
          await active.expire(key, ttlSeconds);
        return count;
      });
    },
    close,
  };
}
type MemoryEntry = { value: string; expiresAt?: number };
export class InMemoryCache implements CacheClient {
  private readonly values = new Map<string, MemoryEntry>();
  constructor(private readonly now: () => number = Date.now) {}
  private read(key: string): MemoryEntry | undefined {
    const entry = this.values.get(key);
    if (entry?.expiresAt !== undefined && entry.expiresAt <= this.now()) {
      this.values.delete(key);
      return undefined;
    }
    return entry;
  }
  async get(key: string): Promise<string | null> {
    return this.read(key)?.value ?? null;
  }
  async set(key: string, value: string, ttlSeconds?: number): Promise<void> {
    validTtl(ttlSeconds);
    const expiresAt =
      ttlSeconds === undefined ? undefined : this.now() + ttlSeconds * 1000;
    this.values.set(key, { value, expiresAt });
  }
  async del(key: string): Promise<void> {
    this.values.delete(key);
  }
  async incr(key: string, ttlSeconds?: number): Promise<number> {
    validTtl(ttlSeconds);
    const entry = this.read(key);
    const previous = entry ? Number(entry.value) : 0;
    if (!Number.isInteger(previous))
      throw new Error("El valor de caché no es entero");
    const count = previous + 1;
    const expiresAt = entry
      ? entry.expiresAt
      : ttlSeconds === undefined
        ? undefined
        : this.now() + ttlSeconds * 1000;
    this.values.set(key, { value: String(count), expiresAt });
    return count;
  }
}
export async function withCacheFallback<T>(
  operation: () => Promise<T>,
  fallback: () => Promise<T> | T,
): Promise<T> {
  try {
    return await operation();
  } catch (error: unknown) {
    if (!(error instanceof CacheUnavailableError)) throw error;
    return fallback();
  }
}
let liveCache: ReturnType<typeof createRedisCache> | undefined;
const activeCache = () =>
  (liveCache ??= createRedisCache(configServer.redis.url));
export const cache: CacheClient = {
  get: (key) => activeCache().get(key),
  set: (key, value, ttlSeconds) => activeCache().set(key, value, ttlSeconds),
  del: (key) => activeCache().del(key),
  incr: (key, ttlSeconds) => activeCache().incr(key, ttlSeconds),
};
export function closeCache(): void {
  liveCache?.close();
  liveCache = undefined;
}
