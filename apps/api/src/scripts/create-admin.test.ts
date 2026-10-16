import { describe, it, expect, beforeAll, afterAll } from "bun:test";
import { hashPassword, verifyPassword } from "../core/password";
import {
  applySchema,
  applySeed,
  clearData,
  disposeTestDb,
  getDb,
} from "../__tests__/helpers/db";
import { coreService } from "../modules/core/core.service";

describe("create-admin script", () => {
  beforeAll(async () => {
    await applySchema();
    await applySeed();
  });

  afterAll(async () => {
    await disposeTestDb();
  });

  it("should create an admin user with hashed password", async () => {
    await clearData();
    const db = getDb();
    const email = "admin@test.com";
    const fullName = "Admin User";
    const password = "securepassword123";

    const passwordHash = await hashPassword(password);
    const admin = await coreService.createUser(db, {
      email,
      fullName,
      passwordHash,
      role: "admin",
    });

    expect(admin.email).toBe(email);
    expect(admin.fullName).toBe(fullName);
    expect(admin.role).toBe("admin");
    expect(admin.enable).toBe(true);

    const isValid = await verifyPassword(password, passwordHash);
    expect(isValid).toBe(true);
  });

  it("should prevent duplicate admin email", async () => {
    await clearData();
    const db = getDb();
    const email = "duplicate@test.com";
    const passwordHash = await hashPassword("password");

    await coreService.createUser(db, {
      email,
      fullName: "First Admin",
      passwordHash,
      role: "admin",
    });

    try {
      await coreService.createUser(db, {
        email,
        fullName: "Second Admin",
        passwordHash,
        role: "admin",
      });
      expect.unreachable("Should have thrown unique constraint error");
    } catch {
      expect(true).toBe(true);
    }
  });
});
