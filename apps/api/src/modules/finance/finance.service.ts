import { and, desc, eq, sql } from "drizzle-orm";
import { badRequest, conflict, notFound, pgErrorCode } from "../../core/errors";
import { fromCents, toCents } from "../../core/money";
import type { DB } from "../../db/connection";
import * as schema from "../../db/schema";

type Transaction = Parameters<Parameters<DB["transaction"]>[0]>[0];
type Executor = DB | Transaction;
type ReconciliationInput = {
  sessionId: number;
  countedCash: number;
  countedYape: number;
  countedCard: number;
  observation?: string;
};
export type MethodTotals = {
  cash: number;
  yape: number;
  card: number;
  other: number;
};

// What the system says was collected in a session, by payment kind. Only the
// sales of that cash session count, never another seller's.
export async function sessionTotals(
  db: Executor,
  sessionId: number,
): Promise<MethodTotals> {
  const rows = await db
    .select({
      kind: schema.salesPaymentMethods.kind,
      amount: sql<string>`COALESCE(SUM(${schema.salesPayments.amount}), 0)`,
    })
    .from(schema.salesPayments)
    .innerJoin(
      schema.salesOrders,
      eq(schema.salesPayments.orderId, schema.salesOrders.id),
    )
    .innerJoin(
      schema.salesPaymentMethods,
      eq(schema.salesPayments.methodId, schema.salesPaymentMethods.id),
    )
    .where(eq(schema.salesOrders.cashSessionId, sessionId))
    .groupBy(schema.salesPaymentMethods.kind);
  const totals: MethodTotals = { cash: 0, yape: 0, card: 0, other: 0 };
  for (const row of rows) totals[row.kind] = Number(row.amount);
  return totals;
}

function reconciliationResult(
  id: number,
  data: ReconciliationInput,
  system: MethodTotals,
) {
  const counted = {
    cash: data.countedCash,
    yape: data.countedYape,
    card: data.countedCard,
  };
  const diff = (a: number, b: number) => fromCents(toCents(a) - toCents(b));
  return {
    success: true,
    reconciliationId: id,
    counted,
    system: { cash: system.cash, yape: system.yape, card: system.card },
    difference: {
      cash: diff(counted.cash, system.cash),
      yape: diff(counted.yape, system.yape),
      card: diff(counted.card, system.card),
    },
  };
}

async function lockOpenSession(tx: Transaction, sessionId: number) {
  const [session] = await tx
    .select()
    .from(schema.financeCashSessions)
    .where(eq(schema.financeCashSessions.id, sessionId))
    .for("update");
  if (!session) throw notFound("Sesión de caja no encontrada");
  if (session.status !== "open") throw conflict("La caja ya está cerrada");
  return session;
}

export const financeService = {
  openSession: async (
    db: DB,
    data: { userId: number; openingBalance: number },
  ) => {
    if (!(data.openingBalance >= 0))
      throw badRequest("El monto inicial no puede ser negativo");
    try {
      const [session] = await db
        .insert(schema.financeCashSessions)
        .values({
          userId: data.userId,
          openingBalance: data.openingBalance,
          expectedBalance: data.openingBalance,
          status: "open",
        })
        .returning();
      return {
        success: true,
        sessionId: session.id,
        openedAt: session.openedAt,
        openingBalance: session.openingBalance,
        status: "open",
      };
    } catch (error: unknown) {
      // The partial unique index allows a single open session per user.
      if (pgErrorCode(error) === "23505")
        throw conflict("El usuario ya tiene una sesión de caja abierta");
      throw error;
    }
  },

  getActiveSession: async (db: DB, userId: number) => {
    const [session] = await db
      .select()
      .from(schema.financeCashSessions)
      .where(
        and(
          eq(schema.financeCashSessions.userId, userId),
          eq(schema.financeCashSessions.status, "open"),
        ),
      );
    return session ?? null;
  },

  getSessionOwner: async (db: DB, sessionId: number) => {
    const [session] = await db
      .select({ userId: schema.financeCashSessions.userId })
      .from(schema.financeCashSessions)
      .where(eq(schema.financeCashSessions.id, sessionId));
    return session?.userId ?? null;
  },

  // Everything the cash screen needs: the session, its movements, the sales
  // totals by payment kind and the last count, if any.
  getSessionDetail: async (db: DB, sessionId: number) => {
    const [session] = await db
      .select()
      .from(schema.financeCashSessions)
      .where(eq(schema.financeCashSessions.id, sessionId));
    if (!session) throw notFound("Sesión de caja no encontrada");
    const transactions = await db
      .select()
      .from(schema.financeCashTransactions)
      .where(eq(schema.financeCashTransactions.sessionId, sessionId))
      .orderBy(desc(schema.financeCashTransactions.createdAt));
    const [sales] = await db
      .select({
        count: sql<number>`COUNT(*)::int`,
        total: sql<string>`COALESCE(SUM(${schema.salesOrders.total}), 0)`,
      })
      .from(schema.salesOrders)
      .where(eq(schema.salesOrders.cashSessionId, sessionId));
    const [lastCount] = await db
      .select()
      .from(schema.financeReconciliations)
      .where(eq(schema.financeReconciliations.sessionId, sessionId))
      .orderBy(desc(schema.financeReconciliations.id))
      .limit(1);
    return {
      session,
      transactions,
      sales: { count: sales.count, total: Number(sales.total) },
      totals: await sessionTotals(db, sessionId),
      lastCount: lastCount ?? null,
    };
  },

  closeSession: async (
    db: DB,
    data: { sessionId: number; actualBalance: number; notes?: string },
  ) => {
    if (!(data.actualBalance >= 0))
      throw badRequest("El efectivo contado no puede ser negativo");
    return db.transaction(async (tx) => {
      const session = await lockOpenSession(tx, data.sessionId);
      const difference = fromCents(
        toCents(data.actualBalance) - toCents(session.expectedBalance),
      );
      const [updated] = await tx
        .update(schema.financeCashSessions)
        .set({
          status: "closed",
          closedAt: new Date(),
          actualBalance: data.actualBalance,
          difference,
          notes: data.notes ?? null,
        })
        .where(eq(schema.financeCashSessions.id, data.sessionId))
        .returning();
      return updated;
    });
  },

  addTransaction: async (
    db: DB,
    data: {
      sessionId: number;
      type: "ingreso" | "egreso";
      amount: number;
      reason: string;
    },
  ) => {
    if (!(data.amount > 0)) throw badRequest("El monto debe ser mayor a 0");
    return db.transaction(async (tx) => {
      const session = await lockOpenSession(tx, data.sessionId);
      const delta = data.type === "ingreso" ? data.amount : -data.amount;
      if (toCents(session.expectedBalance) + toCents(delta) < 0)
        throw badRequest("No hay suficiente efectivo en caja para ese egreso");
      const [transaction] = await tx
        .insert(schema.financeCashTransactions)
        .values({
          sessionId: data.sessionId,
          type: data.type,
          amount: data.amount,
          reason: data.reason,
        })
        .returning();
      await tx
        .update(schema.financeCashSessions)
        .set({
          expectedBalance: sql`${schema.financeCashSessions.expectedBalance} + ${delta}`,
        })
        .where(eq(schema.financeCashSessions.id, data.sessionId));
      return {
        success: true,
        transactionId: transaction.id,
        type: data.type,
        amount: data.amount,
        reason: data.reason,
      };
    });
  },

  createReconciliation: async (db: DB, data: ReconciliationInput) => {
    return db.transaction(async (tx) => {
      const [session] = await tx
        .select({ id: schema.financeCashSessions.id })
        .from(schema.financeCashSessions)
        .where(eq(schema.financeCashSessions.id, data.sessionId));
      if (!session) throw notFound(`Sesión ${data.sessionId} no encontrada`);
      const totals = await sessionTotals(tx, data.sessionId);
      // Cash in the drawer also includes the float and the manual movements,
      // so the system figure for cash is the session's expected balance.
      const [{ expected }] = await tx
        .select({ expected: schema.financeCashSessions.expectedBalance })
        .from(schema.financeCashSessions)
        .where(eq(schema.financeCashSessions.id, data.sessionId));
      const system = { ...totals, cash: expected };
      const [recon] = await tx
        .insert(schema.financeReconciliations)
        .values({
          sessionId: data.sessionId,
          countedCash: data.countedCash,
          countedYape: data.countedYape,
          countedCard: data.countedCard,
          systemCash: system.cash,
          systemYape: system.yape,
          systemCard: system.card,
          observation: data.observation ?? null,
        })
        .returning();
      return reconciliationResult(recon.id, data, system);
    });
  },

  // Newest first. Optional filters: one user, and the day range in which the
  // session was opened (inclusive, server TZ).
  getSessions: async (
    db: DB,
    userId?: number,
    range?: { from: string; to: string },
  ) => {
    const sessions = schema.financeCashSessions;
    return db
      .select({
        id: schema.financeCashSessions.id,
        userId: schema.financeCashSessions.userId,
        userName: schema.coreUsers.fullName,
        openedAt: schema.financeCashSessions.openedAt,
        closedAt: schema.financeCashSessions.closedAt,
        openingBalance: schema.financeCashSessions.openingBalance,
        expectedBalance: schema.financeCashSessions.expectedBalance,
        actualBalance: schema.financeCashSessions.actualBalance,
        difference: schema.financeCashSessions.difference,
        status: schema.financeCashSessions.status,
        notes: schema.financeCashSessions.notes,
      })
      .from(schema.financeCashSessions)
      .leftJoin(
        schema.coreUsers,
        eq(schema.financeCashSessions.userId, schema.coreUsers.id),
      )
      .where(
        and(
          userId === undefined ? undefined : eq(sessions.userId, userId),
          range ? sql`${sessions.openedAt} >= ${range.from}::date` : undefined,
          range ? sql`${sessions.openedAt} < ${range.to}::date + 1` : undefined,
        ),
      )
      .orderBy(desc(schema.financeCashSessions.openedAt))
      .limit(500);
  },
};
