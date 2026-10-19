import type { DB } from "../../db/connection";
import * as schema from "../../db/schema";
import { eq, and, sql } from "drizzle-orm";

type Transaction = Parameters<Parameters<DB["transaction"]>[0]>[0];
type ReconciliationInput = {
  sessionId: number;
  countedCash: number;
  countedYape: number;
  countedCard: number;
  observation?: string;
};

async function getSystemTotals(tx: Transaction, openedAt: Date) {
  const payments = await tx
    .select({
      methodName: schema.salesPaymentMethods.name,
      amount: schema.salesPayments.amount,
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
    .where(sql`${schema.salesOrders.createdAt} >= ${openedAt}`);

  const totals = { cash: 0, yape: 0, card: 0 };
  for (const payment of payments) {
    if (payment.methodName === "Efectivo") totals.cash += payment.amount;
    else if (payment.methodName === "Yape/Plin") totals.yape += payment.amount;
    else if (payment.methodName === "POS Niubiz") totals.card += payment.amount;
  }
  return totals;
}

function reconciliationResult(
  id: number,
  data: ReconciliationInput,
  system: { cash: number; yape: number; card: number },
) {
  const counted = {
    cash: data.countedCash,
    yape: data.countedYape,
    card: data.countedCard,
  };
  return {
    success: true,
    reconciliationId: id,
    counted,
    system,
    difference: {
      cash: counted.cash - system.cash,
      yape: counted.yape - system.yape,
      card: counted.card - system.card,
    },
  };
}

async function assertOpenSession(
  tx: Transaction,
  sessionId: number,
): Promise<void> {
  const [existing] = await tx
    .select({ id: schema.financeCashSessions.id })
    .from(schema.financeCashSessions)
    .where(
      and(
        eq(schema.financeCashSessions.id, sessionId),
        eq(schema.financeCashSessions.status, "open"),
      ),
    );
  if (!existing)
    throw new Error(`La sesión de caja con ID ${sessionId} no está abierta`);
}

export const financeService = {
  openSession: async (
    db: DB,
    data: { userId: number; openingBalance: number },
  ) => {
    const existing = await db
      .select({ id: schema.financeCashSessions.id })
      .from(schema.financeCashSessions)
      .where(
        and(
          eq(schema.financeCashSessions.userId, data.userId),
          eq(schema.financeCashSessions.status, "open"),
        ),
      );

    if (existing.length > 0)
      throw new Error("El usuario ya tiene una sesión de caja abierta");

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

  closeSession: async (
    db: DB,
    data: { sessionId: number; actualBalance: number; notes?: string },
  ) => {
    return db.transaction(async (tx) => {
      const [session] = await tx
        .select({ expectedBalance: schema.financeCashSessions.expectedBalance })
        .from(schema.financeCashSessions)
        .where(eq(schema.financeCashSessions.id, data.sessionId));

      if (!session) throw new Error("Sesión no encontrada");

      const difference = data.actualBalance - session.expectedBalance;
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
    return db.transaction(async (tx) => {
      await assertOpenSession(tx, data.sessionId);
      const [transaction] = await tx
        .insert(schema.financeCashTransactions)
        .values({
          sessionId: data.sessionId,
          type: data.type,
          amount: data.amount,
          reason: data.reason,
        })
        .returning();

      const delta = data.type === "ingreso" ? data.amount : -data.amount;
      await tx
        .update(schema.financeCashSessions)
        .set({ expectedBalance: sql`expected_balance + ${delta}` })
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
        .select({ openedAt: schema.financeCashSessions.openedAt })
        .from(schema.financeCashSessions)
        .where(eq(schema.financeCashSessions.id, data.sessionId));

      if (!session) throw new Error(`Sesión ${data.sessionId} no encontrada`);

      const system = await getSystemTotals(tx, session.openedAt);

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

  getSessionOwner: async (db: DB, sessionId: number) => {
    const [session] = await db
      .select({ userId: schema.financeCashSessions.userId })
      .from(schema.financeCashSessions)
      .where(eq(schema.financeCashSessions.id, sessionId));
    return session?.userId ?? null;
  },

  getSessions: async (db: DB, userId?: number) => {
    const query = db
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
        userId === undefined
          ? undefined
          : eq(schema.financeCashSessions.userId, userId),
      );
    return query.orderBy(sql`${schema.financeCashSessions.openedAt} DESC`);
  },
};
