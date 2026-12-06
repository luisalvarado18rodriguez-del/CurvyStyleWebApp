import type { DB } from "../../db/connection";
import { coreUsers } from "../../db/schema";
import { eq } from "drizzle-orm";

type CoreUser = typeof coreUsers.$inferSelect;
type UserRole = "admin" | "seller";
type CreateUser = {
  email: string;
  passwordHash: string;
  fullName: string;
  role?: UserRole;
};
type SaveUser = {
  email: string;
  password_hash: string;
  full_name: string;
  role?: UserRole;
};
type UpdateUser = {
  id: number;
  email?: string;
  passwordHash?: string;
  fullName?: string;
  role?: UserRole;
  enable?: boolean;
};

const omitPasswordHash = ({ passwordHash: _hash, ...user }: CoreUser) => user;

export const coreService = {
  getUserCredentials: async (db: DB, email: string) => {
    const [user] = await db
      .select({
        id: coreUsers.id,
        email: coreUsers.email,
        passwordHash: coreUsers.passwordHash,
        enable: coreUsers.enable,
      })
      .from(coreUsers)
      .where(eq(coreUsers.email, email));
    return user ?? null;
  },

  getUserLoginData: async (db: DB, id: number) => {
    const [user] = await db
      .select({
        id: coreUsers.id,
        email: coreUsers.email,
        fullName: coreUsers.fullName,
        role: coreUsers.role,
      })
      .from(coreUsers)
      .where(eq(coreUsers.id, id));
    return user ?? null;
  },

  getPasswordHash: async (db: DB, id: number) => {
    const [user] = await db
      .select({ passwordHash: coreUsers.passwordHash })
      .from(coreUsers)
      .where(eq(coreUsers.id, id));
    return user?.passwordHash ?? null;
  },

  isUserEnabled: async (db: DB, id: number) => {
    const [user] = await db
      .select({ enable: coreUsers.enable })
      .from(coreUsers)
      .where(eq(coreUsers.id, id));
    return user?.enable === true;
  },

  getUsers: async (db: DB) => {
    return db
      .select({
        id: coreUsers.id,
        email: coreUsers.email,
        fullName: coreUsers.fullName,
        role: coreUsers.role,
        enable: coreUsers.enable,
        createdAt: coreUsers.createdAt,
      })
      .from(coreUsers);
  },

  createUser: async (db: DB, data: CreateUser) => {
    const [user] = await db
      .insert(coreUsers)
      .values({
        email: data.email,
        passwordHash: data.passwordHash,
        fullName: data.fullName,
        role: data.role || "seller",
      })
      .returning();
    return omitPasswordHash(user);
  },

  saveUser: async (db: DB, data: SaveUser) => {
    const [user] = await db
      .insert(coreUsers)
      .values({
        email: data.email,
        passwordHash: data.password_hash,
        fullName: data.full_name,
        role: data.role || "seller",
      })
      .returning();
    return omitPasswordHash(user);
  },

  updateUser: async (db: DB, data: UpdateUser) => {
    const updates: Partial<typeof coreUsers.$inferInsert> = {};
    if (data.email !== undefined) updates.email = data.email;
    if (data.passwordHash !== undefined)
      updates.passwordHash = data.passwordHash;
    if (data.fullName !== undefined) updates.fullName = data.fullName;
    if (data.role !== undefined) updates.role = data.role;
    if (data.enable !== undefined) updates.enable = data.enable;
    const [user] = await db
      .update(coreUsers)
      .set(updates)
      .where(eq(coreUsers.id, data.id))
      .returning();
    return user ? omitPasswordHash(user) : user;
  },

  deleteUser: async (db: DB, id: number) => {
    await db.delete(coreUsers).where(eq(coreUsers.id, id));
    return { success: true, id };
  },
};
