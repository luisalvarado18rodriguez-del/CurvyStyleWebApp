import { Elysia, status } from "elysia";
import type { AuthGuard } from "../../core/auth.guard";
import { db, type DB } from "../../db/connection";
import { financeService } from "./finance.service";

type OpenInput = Parameters<typeof financeService.openSession>[1];
type CloseInput = Parameters<typeof financeService.closeSession>[1];
type TransactionInput = Parameters<typeof financeService.addTransaction>[1];
type ReconciliationInput = Parameters<
  typeof financeService.createReconciliation
>[1];

async function attempt<T>(operation: () => Promise<T>) {
  try {
    return await operation();
  } catch (error: unknown) {
    return status(400, {
      error: error instanceof Error ? error.message : String(error),
    });
  }
}

async function activeSession(database: DB, userIdText?: string) {
  const userId = Number(userIdText);
  if (!userId) return status(400, { error: "userId query param is required" });
  const session = await financeService.getActiveSession(database, userId);
  return session ? { session } : status(404, { session: null });
}

export function createFinanceRoutes(guard: AuthGuard, database: DB = db) {
  return new Elysia({ prefix: "/finance" })
    .use(guard)
    .guard({ requireAuth: true }, (app) =>
      app
        .get("/sessions", () => financeService.getSessions(database))
        .post("/sessions", ({ body, authUser }) =>
          attempt(() =>
            financeService.openSession(database, {
              ...(body as OpenInput),
              userId: Number(authUser.id),
            }),
          ),
        )
        .get("/sessions/active", ({ query }) =>
          activeSession(database, query.userId),
        )
        .patch("/sessions/:id/close", ({ params, body }) =>
          attempt(() =>
            financeService.closeSession(database, {
              sessionId: Number(params.id),
              ...(body as Omit<CloseInput, "sessionId">),
            }),
          ),
        )
        .post("/sessions/:id/transactions", ({ params, body }) =>
          attempt(() =>
            financeService.addTransaction(database, {
              sessionId: Number(params.id),
              ...(body as Omit<TransactionInput, "sessionId">),
            }),
          ),
        )
        .post("/reconciliations", ({ body }) =>
          attempt(() =>
            financeService.createReconciliation(
              database,
              body as ReconciliationInput,
            ),
          ),
        ),
    );
}
