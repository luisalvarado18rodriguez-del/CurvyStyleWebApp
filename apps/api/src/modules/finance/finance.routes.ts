import { Elysia, status } from "elysia";
import type { AuthGuard, AuthUser } from "../../core/auth.guard";
import { db, type DB } from "../../db/connection";
import { financeService } from "./finance.service";

type OpenInput = Parameters<typeof financeService.openSession>[1];
type CloseInput = Parameters<typeof financeService.closeSession>[1];
type TransactionInput = Parameters<typeof financeService.addTransaction>[1];
type ReconciliationInput = Parameters<
  typeof financeService.createReconciliation
>[1];

const isAdmin = (user: AuthUser) => user.role === "admin";

async function attempt<T>(operation: () => Promise<T>) {
  try {
    return await operation();
  } catch (error: unknown) {
    return status(400, {
      error: error instanceof Error ? error.message : String(error),
    });
  }
}

// Sellers only touch their own cash sessions; a foreign or missing session
// answers 404 so ids of other sellers' sessions are not revealed.
async function asOwner<T>(
  database: DB,
  user: AuthUser,
  sessionId: number,
  operation: () => Promise<T>,
) {
  if (!isAdmin(user)) {
    const ownerId = await financeService.getSessionOwner(database, sessionId);
    if (ownerId !== Number(user.id))
      return status(404, { error: "Sesión no encontrada" });
  }
  return attempt(operation);
}

async function activeSession(
  database: DB,
  user: AuthUser,
  userIdText?: string,
) {
  // Only an admin may look up another user's session.
  const userId =
    isAdmin(user) && userIdText ? Number(userIdText) : Number(user.id);
  if (!userId) return status(400, { error: "userId inválido" });
  const session = await financeService.getActiveSession(database, userId);
  return session ? { session } : status(404, { session: null });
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
        .post("/sessions", ({ body, authUser }) =>
          attempt(() =>
            financeService.openSession(database, {
              ...(body as OpenInput),
              userId: Number(authUser.id),
            }),
          ),
        )
        .get("/sessions/active", ({ query, authUser }) =>
          activeSession(database, authUser, query.userId),
        )
        .patch("/sessions/:id/close", ({ params, body, authUser }) =>
          asOwner(database, authUser, Number(params.id), () =>
            financeService.closeSession(database, {
              ...(body as Omit<CloseInput, "sessionId">),
              sessionId: Number(params.id),
            }),
          ),
        )
        .post("/sessions/:id/transactions", ({ params, body, authUser }) =>
          asOwner(database, authUser, Number(params.id), () =>
            financeService.addTransaction(database, {
              ...(body as Omit<TransactionInput, "sessionId">),
              sessionId: Number(params.id),
            }),
          ),
        )
        .post("/reconciliations", ({ body, authUser }) => {
          const input = body as ReconciliationInput;
          return asOwner(database, authUser, Number(input.sessionId), () =>
            financeService.createReconciliation(database, input),
          );
        }),
    );
}
