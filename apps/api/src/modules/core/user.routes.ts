import { Elysia } from "elysia";
import type { AuthGuard } from "../../core/auth.guard";
import { hashPassword } from "../../core/password";
import type { SessionService } from "../../core/session";
import { db, type DB } from "../../db/connection";
import { coreService } from "./core.service";

type UserBody = {
  email: string;
  password?: string;
  fullName: string;
  role?: "admin" | "seller";
  enable?: boolean;
};

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

// Disabling a user ends every session; a new password ends all but the caller's.
async function revokeAfterUpdate(
  sessions: SessionService,
  userId: number,
  update: Partial<UserBody>,
  actorSid: string,
) {
  if (update.enable === false) await sessions.revokeUserSessions(userId);
  else if (update.password) await sessions.revokeUserSessions(userId, actorSid);
}

export function createUserRoutes(
  guard: AuthGuard,
  sessions: SessionService,
  database: DB = db,
) {
  return new Elysia({ prefix: "/users" })
    .use(guard)
    .guard({ requireAdmin: true }, (app) =>
      app
        .get("/", () => coreService.getUsers(database))
        .post("/", async ({ body, status }) => {
          try {
            const { password, ...userData } = body as UserBody;
            const passwordHash = await hashPassword(password!);
            return await coreService.createUser(database, {
              ...userData,
              passwordHash,
            });
          } catch (error: unknown) {
            return status(400, { message: messageOf(error) });
          }
        })
        .put("/:id", async ({ params, body, status, authUser }) => {
          try {
            const { password, ...userData } = body as Partial<UserBody>;
            const updateData = { id: parseInt(params.id), ...userData };
            if (password)
              Object.assign(updateData, {
                passwordHash: await hashPassword(password),
              });
            const user = await coreService.updateUser(database, updateData);
            if (user)
              await revokeAfterUpdate(
                sessions,
                user.id,
                body as Partial<UserBody>,
                authUser.sid,
              );
            return user;
          } catch (error: unknown) {
            return status(400, { message: messageOf(error) });
          }
        })
        .delete("/:id", async ({ params }) => {
          const id = parseInt(params.id);
          await sessions.revokeUserSessions(id);
          return coreService.deleteUser(database, id);
        }),
    );
}
