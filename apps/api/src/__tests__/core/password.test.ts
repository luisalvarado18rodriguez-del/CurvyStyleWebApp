import { describe, it, expect } from "bun:test";
import { hashPassword, verifyPassword } from "../../core/password";

describe("hashPassword", () => {
  it('returns a string in "salt:hash" format', async () => {
    const hash = await hashPassword("mypassword123");
    expect(hash).toContain(":");
    const parts = hash.split(":");
    expect(parts).toHaveLength(2);
    expect(parts[0].length).toBeGreaterThan(0);
    expect(parts[1].length).toBeGreaterThan(0);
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
