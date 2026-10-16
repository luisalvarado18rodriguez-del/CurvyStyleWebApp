import { Elysia } from "elysia";
import { authGuard } from "../../core/auth.guard";
import { hashPassword } from "../../core/password";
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

export function createUserRoutes(database: DB = db) {
  return new Elysia({ prefix: "/users" })
    .use(authGuard)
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
        .put("/:id", async ({ params, body, status }) => {
          try {
            const { password, ...userData } = body as Partial<UserBody>;
            const updateData = { id: parseInt(params.id), ...userData };
            if (password)
              Object.assign(updateData, {
                passwordHash: await hashPassword(password),
              });
            return await coreService.updateUser(database, updateData);
          } catch (error: unknown) {
            return status(400, { message: messageOf(error) });
          }
        })
        .delete("/:id", ({ params }) =>
          coreService.deleteUser(database, parseInt(params.id)),
        ),
    );
}
