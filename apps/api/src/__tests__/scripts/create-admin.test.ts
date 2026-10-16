import { afterAll, afterEach, beforeAll, describe, expect, it } from "bun:test";
import { verifyPassword } from "../../core/password";
import { coreUsers } from "../../db/schema";
import { createAdmin } from "../../scripts/create-admin";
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

describe("createAdmin", () => {
  it("creates an admin and stores a verifiable password hash", async () => {
    const password = "securepassword123";
    const result = await createAdmin(getDb(), {
      email: "admin@test.com",
      fullName: "Admin User",
      password,
    });
    const [stored] = await getDb().select().from(coreUsers);

    expect(result).toEqual({
      created: true,
      id: stored.id,
      email: "admin@test.com",
    });
    expect(stored.fullName).toBe("Admin User");
    expect(stored.role).toBe("admin");
    expect(stored.enable).toBe(true);
    expect(stored.passwordHash).not.toBe(password);
    expect(await verifyPassword(password, stored.passwordHash)).toBe(true);
  });

  it("returns the existing ID and leaves exactly one user on repeat", async () => {
    const input = {
      email: "duplicate@test.com",
      fullName: "First Admin",
      password: "first-password",
    };
    const first = await createAdmin(getDb(), input);
    const second = await createAdmin(getDb(), {
      ...input,
      fullName: "Ignored Name",
      password: "ignored-password",
    });
    const users = await getDb().select().from(coreUsers);

    expect(first.created).toBe(true);
    expect(second).toEqual({
      created: false,
      id: first.id,
      email: input.email,
    });
    expect(users).toHaveLength(1);
    expect(users[0].fullName).toBe(input.fullName);
    expect(await verifyPassword(input.password, users[0].passwordHash)).toBe(
      true,
    );
  });

  it("preserves the supplied email and full name without normalization", async () => {
    const input = {
      email: " Mixed@Example.Com ",
      fullName: "  Mixed Name  ",
      password: "password",
    };
    const result = await createAdmin(getDb(), input);
    const [stored] = await getDb().select().from(coreUsers);

    expect(result.email).toBe(input.email);
    expect(stored.email).toBe(input.email);
    expect(stored.fullName).toBe(input.fullName);
  });

  it("does not change an unrelated user", async () => {
    const other = await insertTestUser({
      email: "seller@test.com",
      fullName: "Existing Seller",
      role: "seller",
    });
    await createAdmin(getDb(), {
      email: "admin@test.com",
      fullName: "Admin User",
      password: "password",
    });
    const users = await getDb().select().from(coreUsers);
    const unchanged = users.find((user) => user.id === other.id);

    expect(users).toHaveLength(2);
    expect(unchanged).toEqual(other);
  });
});
