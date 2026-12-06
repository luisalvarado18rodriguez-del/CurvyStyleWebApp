import { Elysia, t } from "elysia";
import { audit } from "../../core/audit";
import type { AuthGuard, AuthUser } from "../../core/auth.guard";
import { defaultClientIp } from "../../core/client-ip";
import { badRequest, notFound } from "../../core/errors";
import { db, type DB } from "../../db/connection";
import { dayRange, dayRangeQuery } from "../../core/day-range";
import { financeService } from "./finance.service";

const money = (max = 1_000_000) => t.Number({ minimum: 0, maximum: max });
const idParams = t.Object({ id: t.Integer({ minimum: 1 }) });

const isAdmin = (user: AuthUser) => user.role === "admin";

// Cash counts are blind for sellers: they never receive what the system
// expects, what they counted against it, or the difference. Otherwise "it
// balances" tells them how much could go missing unnoticed. Admins see all.
type Amounts = {
  expectedBalance?: unknown;
  actualBalance?: unknown;
  difference?: unknown;
};
function blind<T extends Amounts>(session: T) {
  const { expectedBalance, actualBalance, difference, ...rest } = session;
  return rest;
}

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
        .get(
          "/sessions",
          async ({ authUser, query }) => {
            const range = dayRange(query, false);
            if (isAdmin(authUser))
              return financeService.getSessions(database, query.userId, range);
            const own = await financeService.getSessions(
              database,
              Number(authUser.id),
              range,
            );
            return own.map(blind);
          },
          {
            query: t.Object({
              ...dayRangeQuery,
              userId: t.Optional(t.Numeric({ minimum: 1 })),
            }),
          },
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
          if (!session) return status(404, { session: null });
          return { session: isAdmin(authUser) ? session : blind(session) };
        })
        .get(
          "/sessions/:id",
          async ({ params, authUser }) => {
            await assertOwner(database, authUser, params.id);
            const detail = await financeService.getSessionDetail(
              database,
              params.id,
            );
            if (isAdmin(authUser)) return detail;
            // The seller keeps her own movements and how many sales she made.
            return {
              session: blind(detail.session),
              transactions: detail.transactions,
              sales: { count: detail.sales.count },
            };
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
            return isAdmin(authUser) ? closed : blind(closed);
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
            return isAdmin(authUser)
              ? result
              : { success: true, reconciliationId: result.reconciliationId };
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
