import { describe, it, expect, beforeAll, afterEach, afterAll } from "bun:test";
import { coreService } from "../../modules/core/core.service";
import {
  applySchema,
  applySeed,
  clearData,
  disposeTestDb,
  getDb,
  insertTestUser,
} from "../helpers/db";

beforeAll(async () => {
  await applySchema();
  await applySeed();
}, 30000);

afterEach(async () => {
  await clearData();
  await applySeed();
}, 30000);

afterAll(disposeTestDb, 30000);

describe("coreService.getUserCredentials", () => {
  it("returns credentials for an existing email", async () => {
    const db = getDb();
    await insertTestUser({ email: "cred@test.com" });
    const creds = await coreService.getUserCredentials(db, "cred@test.com");
    expect(creds).not.toBeNull();
    expect(creds!.email).toBe("cred@test.com");
    expect(creds!.passwordHash).toBeDefined();
    expect(creds!.enable).toBeDefined();
  });

  it("returns null for a non-existent email", async () => {
    const db = getDb();
    const creds = await coreService.getUserCredentials(db, "nobody@test.com");
    expect(creds).toBeNull();
  });
});

describe("coreService.getUserLoginData", () => {
  it("returns id, email, fullName, role for an existing user", async () => {
    const db = getDb();
    const user = await insertTestUser({
      email: "login@test.com",
      fullName: "Login User",
    });
    const data = await coreService.getUserLoginData(db, user.id);
    expect(data).not.toBeNull();
    expect(data!.id).toBe(user.id);
    expect(data!.email).toBe("login@test.com");
    expect(data!.fullName).toBe("Login User");
    expect(data!.role).toBe("admin");
  });

  it("returns null for a non-existent id", async () => {
    const db = getDb();
    const data = await coreService.getUserLoginData(db, 99999);
    expect(data).toBeNull();
  });
});

describe("coreService.saveUser", () => {
  it("creates a user and returns it", async () => {
    const db = getDb();
    const user = await coreService.saveUser(db, {
      email: "new@test.com",
      password_hash: "salt:hash",
      full_name: "New User",
      role: "seller",
    });
    expect(user.id).toBeGreaterThan(0);
    expect(user.email).toBe("new@test.com");
    expect(user.role).toBe("seller");
  });

  it("defaults role to seller when not provided", async () => {
    const db = getDb();
    const user = await coreService.saveUser(db, {
      email: "defaultrole@test.com",
      password_hash: "salt:hash",
      full_name: "Default Role",
    });
    expect(user.role).toBe("seller");
  });
});

describe("coreService.updateUser", () => {
  it("updates fullName and role", async () => {
    const db = getDb();
    const user = await insertTestUser({ email: "update@test.com" });
    const updated = await coreService.updateUser(db, {
      id: user.id,
      fullName: "Updated Name",
      role: "seller",
    });
    expect(updated.fullName).toBe("Updated Name");
    expect(updated.role).toBe("seller");
  });

  it("disables a user with enable:false", async () => {
    const db = getDb();
    const user = await insertTestUser({ email: "disable@test.com" });
    const updated = await coreService.updateUser(db, {
      id: user.id,
      enable: false,
    });
    expect(updated.enable).toBe(false);
  });
});

describe("coreService.deleteUser", () => {
  it("removes the user and returns success", async () => {
    const db = getDb();
    const user = await insertTestUser({ email: "delete@test.com" });
    const result = await coreService.deleteUser(db, user.id);
    expect(result.success).toBe(true);
    expect(result.id).toBe(user.id);

    const gone = await coreService.getUserLoginData(db, user.id);
    expect(gone).toBeNull();
  });
});

describe("coreService.getUsers", () => {
  it("returns all users", async () => {
    const db = getDb();
    await insertTestUser({ email: "a@test.com" });
    await insertTestUser({ email: "b@test.com" });
    const users = await coreService.getUsers(db);
    expect(users.length).toBe(2);
    expect(users[0]).toHaveProperty("id");
    expect(users[0]).toHaveProperty("email");
    expect(users[0]).not.toHaveProperty("passwordHash");
  });
});
