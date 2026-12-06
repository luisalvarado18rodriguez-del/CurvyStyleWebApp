import { describe, it, expect } from "bun:test";
import {
  hashPassword,
  needsRehash,
  PASSWORD_ITERATIONS,
  verifyPassword,
} from "../../core/password";

describe("hashPassword", () => {
  it("stores the algorithm and the 600k iteration count in the hash", async () => {
    const hash = await hashPassword("mypassword123");
    const parts = hash.split("$");
    expect(parts).toHaveLength(4);
    expect(parts[0]).toBe("pbkdf2_sha256");
    expect(Number(parts[1])).toBe(PASSWORD_ITERATIONS);
    expect(PASSWORD_ITERATIONS).toBeGreaterThanOrEqual(600_000);
    expect(needsRehash(hash)).toBe(false);
  });

  it("produces different hashes for the same password due to random salt", async () => {
    const hash1 = await hashPassword("samepassword");
    const hash2 = await hashPassword("samepassword");
    expect(hash1).not.toBe(hash2);
  });
});

describe("verifyPassword", () => {
  it("returns true for the correct password", async () => {
    const password = "correcthorsebatterystaple";
    const hash = await hashPassword(password);
    expect(await verifyPassword(password, hash)).toBe(true);
  });

  it("returns false for the wrong password", async () => {
    const hash = await hashPassword("correctpassword");
    expect(await verifyPassword("wrongpassword", hash)).toBe(false);
  });

  it("returns false for an empty string when hash was created from a real password", async () => {
    const hash = await hashPassword("actualpassword");
    expect(await verifyPassword("", hash)).toBe(false);
  });
});

describe("legacy hashes", () => {
  // A "salt:hash" value made with the old 100k iterations.
  async function legacyHash(password: string) {
    const modern = await hashPassword(password, 100_000);
    const [, , salt, hash] = modern.split("$");
    return `${salt}:${hash}`;
  }

  it("still verifies and is flagged for rehash", async () => {
    const legacy = await legacyHash("vieja123");
    expect(await verifyPassword("vieja123", legacy)).toBe(true);
    expect(await verifyPassword("otra", legacy)).toBe(false);
    expect(needsRehash(legacy)).toBe(true);
  });

  it("rejects garbage instead of throwing", async () => {
    expect(await verifyPassword("x", "no-es-un-hash")).toBe(false);
    expect(await verifyPassword("x", "pbkdf2_sha256$abc$x$y")).toBe(false);
  });
});
