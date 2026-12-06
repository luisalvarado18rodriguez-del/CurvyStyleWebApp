import { Elysia, t } from "elysia";
import { audit } from "../../core/audit";
import type { AuthGuard, AuthUser } from "../../core/auth.guard";
import { defaultClientIp } from "../../core/client-ip";
import { badRequest, notFound } from "../../core/errors";
import { db, type DB } from "../../db/connection";
import { financeService } from "./finance.service";

const money = (max = 1_000_000) => t.Number({ minimum: 0, maximum: max });
const idParams = t.Object({ id: t.Integer({ minimum: 1 }) });

const isAdmin = (user: AuthUser) => user.role === "admin";

// Sellers only touch their own cash sessions; a foreign or missing session
// answers 404 so ids of other sellers' sessions are not revealed.
async function assertOwner(database: DB, user: AuthUser, sessionId: number) {
  if (isAdmin(user)) return;
  const ownerId = await financeService.getSessionOwner(database, sessionId);
  if (ownerId !== Number(user.id))
    throw notFound("Sesión de caja no encontrada");
}

async function activeSession(
  database: DB,
  user: AuthUser,
  userIdText?: string,
) {
  // Only an admin may look up another user's session.
  const userId =
    isAdmin(user) && userIdText ? Number(userIdText) : Number(user.id);
  if (!Number.isInteger(userId) || userId < 1)
    throw badRequest("userId inválido");
  return financeService.getActiveSession(database, userId);
}

export function createFinanceRoutes(guard: AuthGuard, database: DB = db) {
  return new Elysia({ prefix: "/finance" })
    .use(guard)
    .guard({ requireAuth: true }, (app) =>
      app
        .get("/sessions", ({ authUser }) =>
          financeService.getSessions(
            database,
            isAdmin(authUser) ? undefined : Number(authUser.id),
          ),
        )
        .post(
          "/sessions",
          async ({ body, authUser, request, server }) => {
            const result = await financeService.openSession(database, {
              openingBalance: body.openingBalance,
              userId: Number(authUser.id),
            });
            await audit(database, {
              actorId: Number(authUser.id),
              action: "cash.open",
              entity: "cash_session",
              entityId: result.sessionId,
              data: { openingBalance: body.openingBalance },
              ip: defaultClientIp(request, server),
            });
            return result;
          },
          { body: t.Object({ openingBalance: money() }) },
        )
        .get("/sessions/active", async ({ query, authUser, status }) => {
          const session = await activeSession(database, authUser, query.userId);
          return session ? { session } : status(404, { session: null });
        })
        .get(
          "/sessions/:id",
          async ({ params, authUser }) => {
            await assertOwner(database, authUser, params.id);
            return financeService.getSessionDetail(database, params.id);
          },
          { params: idParams },
        )
        .patch(
          "/sessions/:id/close",
          async ({ params, body, authUser, request, server }) => {
            await assertOwner(database, authUser, params.id);
            const closed = await financeService.closeSession(database, {
              ...body,
              sessionId: params.id,
            });
            await audit(database, {
              actorId: Number(authUser.id),
              action: "cash.close",
              entity: "cash_session",
              entityId: params.id,
              data: {
                expected: closed.expectedBalance,
                counted: closed.actualBalance,
                difference: closed.difference,
              },
              ip: defaultClientIp(request, server),
            });
            return closed;
          },
          {
            params: idParams,
            body: t.Object({
              actualBalance: money(),
              notes: t.Optional(t.String({ maxLength: 500 })),
            }),
          },
        )
        .post(
          "/sessions/:id/transactions",
          async ({ params, body, authUser, request, server }) => {
            await assertOwner(database, authUser, params.id);
            const result = await financeService.addTransaction(database, {
              ...body,
              sessionId: params.id,
            });
            await audit(database, {
              actorId: Number(authUser.id),
              action: `cash.${body.type}`,
              entity: "cash_session",
              entityId: params.id,
              data: { amount: body.amount, reason: body.reason },
              ip: defaultClientIp(request, server),
            });
            return result;
          },
          {
            params: idParams,
            body: t.Object({
              type: t.Union([t.Literal("ingreso"), t.Literal("egreso")]),
              amount: t.Number({ exclusiveMinimum: 0, maximum: 1_000_000 }),
              reason: t.String({ minLength: 1, maxLength: 200 }),
            }),
          },
        )
        .post(
          "/reconciliations",
          async ({ body, authUser, request, server }) => {
            await assertOwner(database, authUser, body.sessionId);
            const result = await financeService.createReconciliation(
              database,
              body,
            );
            await audit(database, {
              actorId: Number(authUser.id),
              action: "cash.count",
              entity: "cash_session",
              entityId: body.sessionId,
              data: { difference: result.difference },
              ip: defaultClientIp(request, server),
            });
            return result;
          },
          {
            body: t.Object({
              sessionId: t.Integer({ minimum: 1 }),
              countedCash: money(),
              countedYape: money(),
              countedCard: money(),
              observation: t.Optional(t.String({ maxLength: 500 })),
            }),
          },
        ),
    );
}
