import { describe, it, expect } from "bun:test";
import { generateToken, verifyToken, validateToken } from "../../core/jwt";

const SECRET = "test-jwt-secret-key-at-least-32-chars!!";

describe("generateToken", () => {
  it("returns a non-empty string", async () => {
    const token = await generateToken({ userId: 1, role: "admin" }, SECRET);
    expect(typeof token).toBe("string");
    expect(token.length).toBeGreaterThan(0);
  });

  it("produces a JWT with 3 dot-separated parts", async () => {
    const token = await generateToken({ userId: 1 }, SECRET);
    expect(token.split(".").length).toBe(3);
  });
});

describe("verifyToken", () => {
  it("returns payload for a valid token", async () => {
    const token = await generateToken({ userId: 42, role: "seller" }, SECRET);
    const payload = await verifyToken(token, SECRET);
    expect(payload).not.toBeNull();
    expect(payload!.userId).toBe(42);
    expect(payload!.role).toBe("seller");
  });

  it("returns null for an invalid token string", async () => {
    const payload = await verifyToken("not.a.valid.token", SECRET);
    expect(payload).toBeNull();
  });

  it("returns null when verifying with the wrong secret", async () => {
    const token = await generateToken({ userId: 1 }, SECRET);
    const payload = await verifyToken(
      token,
      "wrong-secret-wrong-secret-wrong-s!",
    );
    expect(payload).toBeNull();
  });
});

describe("validateToken", () => {
  it("returns payload for a valid Bearer token", async () => {
    const token = await generateToken({ userId: 5, role: "admin" }, SECRET);
    const result = await validateToken(`Bearer ${token}`, SECRET);
    expect("error" in result).toBe(false);
    if (!("error" in result)) {
      expect(result.userId).toBe(5);
    }
  });

  it("returns 401 when Authorization header is undefined", async () => {
    const result = await validateToken(undefined, SECRET);
    expect("error" in result).toBe(true);
    if ("error" in result) expect(result.status).toBe(401);
  });

  it('returns 401 when header does not start with "Bearer "', async () => {
    const token = await generateToken({ userId: 1 }, SECRET);
    const result = await validateToken(`Token ${token}`, SECRET);
    expect("error" in result).toBe(true);
    if ("error" in result) expect(result.status).toBe(401);
  });

  it("returns 401 for a tampered token in the Bearer header", async () => {
    const result = await validateToken("Bearer invalid.token.here", SECRET);
    expect("error" in result).toBe(true);
    if ("error" in result) expect(result.status).toBe(401);
  });
});
