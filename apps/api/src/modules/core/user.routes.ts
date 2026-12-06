import { Elysia, t } from "elysia";
import { audit } from "../../core/audit";
import type { AuthGuard } from "../../core/auth.guard";
import { badRequest, conflict, notFound } from "../../core/errors";
import { hashPassword, verifyPassword } from "../../core/password";
import type { SessionService } from "../../core/session";
import { db, type DB } from "../../db/connection";
import { MIN_PASSWORD_LENGTH } from "./auth.routes";
import { coreService } from "./core.service";

const role = t.Union([t.Literal("admin"), t.Literal("seller")]);
const password = t.String({ minLength: MIN_PASSWORD_LENGTH, maxLength: 128 });
const email = t.String({ format: "email", maxLength: 254 });
const idParams = t.Object({ id: t.Integer({ minimum: 1 }) });

// Only these fields can be written; the id always comes from the URL.
const createBody = t.Object({
  email,
  fullName: t.String({ minLength: 1, maxLength: 120 }),
  password,
  role: t.Optional(role),
});
const updateBody = t.Object({
  email: t.Optional(email),
  fullName: t.Optional(t.String({ minLength: 1, maxLength: 120 })),
  password: t.Optional(password),
  role: t.Optional(role),
  enable: t.Optional(t.Boolean()),
});
type UpdateBody = typeof updateBody.static;

// Disabling a user or changing their role ends every session (the access
// token carries the role); a new password ends all but the caller's.
async function revokeAfterUpdate(
  sessions: SessionService,
  userId: number,
  update: UpdateBody,
  roleChanged: boolean,
  actorSid: string,
) {
  if (update.enable === false || roleChanged)
    await sessions.revokeUserSessions(userId);
  else if (update.password) await sessions.revokeUserSessions(userId, actorSid);
}

export function createUserRoutes(
  guard: AuthGuard,
  sessions: SessionService,
  database: DB = db,
) {
  return (
    new Elysia({ prefix: "/users" })
      .use(guard)
      // Any user can change their own password, knowing the current one.
      .put(
        "/me/password",
        async ({ body, authUser }) => {
          const id = Number(authUser.id);
          const stored = await coreService.getPasswordHash(database, id);
          if (!stored || !(await verifyPassword(body.currentPassword, stored)))
            throw badRequest("La contraseña actual no es correcta");
          if (body.currentPassword === body.newPassword)
            throw badRequest("La nueva contraseña debe ser distinta");
          await coreService.updateUser(database, {
            id,
            passwordHash: await hashPassword(body.newPassword),
          });
          await sessions.revokeUserSessions(id, authUser.sid);
          await audit(database, {
            actorId: id,
            action: "user.password_change",
            entity: "user",
            entityId: id,
          });
          return { message: "Contraseña actualizada" };
        },
        {
          requireAuth: true,
          body: t.Object({
            currentPassword: t.String({ maxLength: 128 }),
            newPassword: password,
          }),
        },
      )
      .guard({ requireAdmin: true }, (app) =>
        app
          .get("/", () => coreService.getUsers(database))
          .post(
            "/",
            async ({ body, authUser }) => {
              const { password: plain, ...userData } = body;
              const user = await coreService.createUser(database, {
                ...userData,
                email: userData.email.trim().toLowerCase(),
                passwordHash: await hashPassword(plain),
              });
              await audit(database, {
                actorId: Number(authUser.id),
                action: "user.create",
                entity: "user",
                entityId: user.id,
                data: { email: user.email, role: user.role },
              });
              return user;
            },
            { body: createBody },
          )
          .put(
            "/:id",
            async ({ params, body, authUser }) => {
              const before = await coreService.getUserLoginData(
                database,
                params.id,
              );
              if (!before) throw notFound("Usuario no encontrado");
              const isSelf = params.id === Number(authUser.id);
              if (
                isSelf &&
                (body.enable === false ||
                  (body.role && body.role !== before.role))
              )
                throw conflict(
                  "No puedes desactivarte ni quitarte el rol de administrador",
                );
              const { password: plain, ...fields } = body;
              const user = await coreService.updateUser(database, {
                ...fields,
                ...(fields.email && {
                  email: fields.email.trim().toLowerCase(),
                }),
                ...(plain && { passwordHash: await hashPassword(plain) }),
                id: params.id,
              });
              if (!user) throw notFound("Usuario no encontrado");
              const roleChanged =
                body.role !== undefined && body.role !== before.role;
              await revokeAfterUpdate(
                sessions,
                user.id,
                body,
                roleChanged,
                authUser.sid,
              );
              await audit(database, {
                actorId: Number(authUser.id),
                action: "user.update",
                entity: "user",
                entityId: user.id,
                data: {
                  fields: Object.keys(body).filter((k) => k !== "password"),
                  ...(plain && { passwordChanged: true }),
                  ...(roleChanged && { from: before.role, to: body.role }),
                },
              });
              return user;
            },
            { params: idParams, body: updateBody },
          )
          // Users with sales cannot be deleted, so "delete" deactivates: the
          // account stops working and its history stays intact.
          .delete(
            "/:id",
            async ({ params, authUser }) => {
              if (params.id === Number(authUser.id))
                throw conflict("No puedes desactivar tu propia cuenta");
              const user = await coreService.updateUser(database, {
                id: params.id,
                enable: false,
              });
              if (!user) throw notFound("Usuario no encontrado");
              await sessions.revokeUserSessions(params.id);
              await audit(database, {
                actorId: Number(authUser.id),
                action: "user.disable",
                entity: "user",
                entityId: params.id,
              });
              return { success: true, id: params.id, enable: false };
            },
            { params: idParams },
          ),
      )
  );
}
