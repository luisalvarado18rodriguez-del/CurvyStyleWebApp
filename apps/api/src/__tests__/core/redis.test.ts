import { describe, expect, it } from "bun:test";
import {
  CacheUnavailableError,
  InMemoryCache,
  createRedisCache,
  withCacheFallback,
} from "../../core/redis";

describe("InMemoryCache", () => {
  it("expires values at the requested second", async () => {
    let now = 1000;
    const cache = new InMemoryCache(() => now);
    await cache.set("session", "value", 2);
    now += 1999;
    expect(await cache.get("session")).toBe("value");
    now += 1;
    expect(await cache.get("session")).toBeNull();
  });

  it("increments counters without extending their first TTL", async () => {
    let now = 0;
    const cache = new InMemoryCache(() => now);
    expect(await cache.incr("attempts", 2)).toBe(1);
    now = 1000;
    expect(await cache.incr("attempts", 20)).toBe(2);
    now = 2000;
    expect(await cache.get("attempts")).toBeNull();
    expect(await cache.incr("attempts", 2)).toBe(1);
    await cache.del("attempts");
    expect(await cache.get("attempts")).toBeNull();
  });
});

describe("Redis cache adapter", () => {
  it("uses EX for TTL and expires only the first counter increment", async () => {
    const calls: string[] = [];
    let count = 0;
    const client = {
      get: async (_key: string) => null,
      set: async (...args: unknown[]) => {
        calls.push(`set:${args.join(":")}`);
        return "OK" as const;
      },
      del: async (_key: string) => 1,
      incr: async (_key: string) => ++count,
      expire: async (key: string, seconds: number) => {
        calls.push(`expire:${key}:${seconds}`);
        return 1;
      },
      close: () => {},
    };
    const cache = createRedisCache("redis://fake", () => client);
    await cache.set("k", "v", 30);
    expect(await cache.incr("counter", 10)).toBe(1);
    expect(await cache.incr("counter", 10)).toBe(2);
    expect(calls).toEqual(["set:k:v:EX:30", "expire:counter:10"]);
    cache.close();
  });

  it("returns a typed error and allows a database fallback", async () => {
    const cache = createRedisCache("");
    await expect(cache.get("k")).rejects.toBeInstanceOf(CacheUnavailableError);
    expect(
      await withCacheFallback(
        () => cache.get("k"),
        () => "database value",
      ),
    ).toBe("database value");
    await expect(
      withCacheFallback(
        async () => {
          throw new Error("business error");
        },
        () => "ignored",
      ),
    ).rejects.toThrow("business error");
  });

  it("times out an unresponsive Redis command and closes its client", async () => {
    let closed = false;
    const client = {
      get: (_key: string) => new Promise<string | null>(() => {}),
      set: async (..._args: unknown[]) => "OK" as const,
      del: async (_key: string) => 1,
      incr: async (_key: string) => 1,
      expire: async (_key: string, _seconds: number) => 1,
      close: () => {
        closed = true;
      },
    };
    const cache = createRedisCache("redis://fake", () => client);
    await expect(cache.get("stalled")).rejects.toBeInstanceOf(
      CacheUnavailableError,
    );
    expect(closed).toBe(true);
  });
});
