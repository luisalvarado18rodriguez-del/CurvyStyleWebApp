import type { DB } from '../../db/config'
import * as schema from '../../db/schema'
import { eq, and, sql } from 'drizzle-orm'

export const financeService = {
  openSession: async (db: DB, data: { userId: number; openingBalance: number }) => {
    const existing = await db
      .select({ id: schema.financeCashSessions.id })
      .from(schema.financeCashSessions)
      .where(and(
        eq(schema.financeCashSessions.userId, data.userId),
        eq(schema.financeCashSessions.status, 'open')
      ))

    if (existing.length > 0) throw new Error('El usuario ya tiene una sesión de caja abierta')

    const [session] = await db.insert(schema.financeCashSessions).values({
      userId: data.userId,
      openingBalance: data.openingBalance,
      expectedBalance: data.openingBalance,
      status: 'open',
    }).returning()

    return { success: true, sessionId: session.id, openedAt: session.openedAt, openingBalance: session.openingBalance, status: 'open' }
  },

  getActiveSession: async (db: DB, userId: number) => {
    const [session] = await db
      .select()
      .from(schema.financeCashSessions)
      .where(and(
        eq(schema.financeCashSessions.userId, userId),
        eq(schema.financeCashSessions.status, 'open')
      ))
    return session ?? null
  },

  closeSession: async (db: DB, data: { sessionId: number; actualBalance: number; notes?: string }) => {
    const [session] = await db
      .select({ expectedBalance: schema.financeCashSessions.expectedBalance })
      .from(schema.financeCashSessions)
      .where(eq(schema.financeCashSessions.id, data.sessionId))

    if (!session) throw new Error('Sesión no encontrada')

    const difference = data.actualBalance - session.expectedBalance
    const [updated] = await db
      .update(schema.financeCashSessions)
      .set({
        status: 'closed',
        closedAt: new Date().toISOString(),
        actualBalance: data.actualBalance,
        difference,
        notes: data.notes ?? null,
      })
      .where(eq(schema.financeCashSessions.id, data.sessionId))
      .returning()
    return updated
  },

  addTransaction: async (db: DB, data: { sessionId: number; type: 'ingreso' | 'egreso'; amount: number; reason: string }) => {
    const [existing] = await db
      .select({ id: schema.financeCashSessions.id })
      .from(schema.financeCashSessions)
      .where(and(
        eq(schema.financeCashSessions.id, data.sessionId),
        eq(schema.financeCashSessions.status, 'open')
      ))

    if (!existing) throw new Error(`La sesión de caja con ID ${data.sessionId} no está abierta`)

    const [transaction] = await db.insert(schema.financeCashTransactions).values({
      sessionId: data.sessionId,
      type: data.type,
      amount: data.amount,
      reason: data.reason,
    }).returning()

    const delta = data.type === 'ingreso' ? data.amount : -data.amount
    await db
      .update(schema.financeCashSessions)
      .set({ expectedBalance: sql`expected_balance + ${delta}` })
      .where(eq(schema.financeCashSessions.id, data.sessionId))

    return { success: true, transactionId: transaction.id, type: data.type, amount: data.amount, reason: data.reason }
  },

  createReconciliation: async (db: DB, data: {
    sessionId: number
    countedCash: number
    countedYape: number
    countedCard: number
    observation?: string
  }) => {
    const [session] = await db
      .select({ openedAt: schema.financeCashSessions.openedAt })
      .from(schema.financeCashSessions)
      .where(eq(schema.financeCashSessions.id, data.sessionId))

    if (!session) throw new Error(`Sesión ${data.sessionId} no encontrada`)

    const payments = await db
      .select({
        methodName: schema.salesPaymentMethods.name,
        amount: schema.salesPayments.amount,
      })
      .from(schema.salesPayments)
      .innerJoin(schema.salesOrders, eq(schema.salesPayments.orderId, schema.salesOrders.id))
      .innerJoin(schema.salesPaymentMethods, eq(schema.salesPayments.methodId, schema.salesPaymentMethods.id))
      .where(sql`${schema.salesOrders.createdAt} >= ${session.openedAt}`)

    let systemCash = 0, systemYape = 0, systemCard = 0
    for (const p of payments) {
      if (p.methodName === 'Efectivo') systemCash += p.amount
      else if (p.methodName === 'Yape/Plin') systemYape += p.amount
      else if (p.methodName === 'POS Niubiz') systemCard += p.amount
    }

    const [recon] = await db.insert(schema.financeReconciliations).values({
      sessionId: data.sessionId,
      countedCash: data.countedCash,
      countedYape: data.countedYape,
      countedCard: data.countedCard,
      systemCash,
      systemYape,
      systemCard,
      observation: data.observation ?? null,
    }).returning()

    return {
      success: true,
      reconciliationId: recon.id,
      counted: { cash: data.countedCash, yape: data.countedYape, card: data.countedCard },
      system: { cash: systemCash, yape: systemYape, card: systemCard },
      difference: {
        cash: data.countedCash - systemCash,
        yape: data.countedYape - systemYape,
        card: data.countedCard - systemCard,
      },
    }
  },

  getSessions: async (db: DB) => {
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
      .leftJoin(schema.coreUsers, eq(schema.financeCashSessions.userId, schema.coreUsers.id))
      .orderBy(sql`${schema.financeCashSessions.openedAt} DESC`)
  },
}
