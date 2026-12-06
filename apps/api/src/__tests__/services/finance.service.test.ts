import { describe, it, expect, beforeAll, afterEach, afterAll } from "bun:test";
import { eq } from "drizzle-orm";
import { financeService } from "../../modules/finance/finance.service";
import { salesService } from "../../modules/sales/sales.service";
import * as schema from "../../db/schema";
import {
  applySchema,
  applySeed,
  clearData,
  disposeTestDb,
  getDb,
  insertTestUser,
  insertTestSession,
  insertTestVariant,
} from "../helpers/db";

beforeAll(async () => {
  await applySchema();
  await applySeed();
}, 30000);

afterEach(async () => {
  await clearData();
  await applySeed();
}, 30000);

afterAll(disposeTestDb, 30000);

describe("financeService.openSession", () => {
  it("creates a new open session and returns sessionId", async () => {
    const db = getDb();
    const user = await insertTestUser();
    const result = await financeService.openSession(db, {
      userId: user.id,
      openingBalance: 200,
    });

    expect(result.success).toBe(true);
    expect(result.sessionId).toBeGreaterThan(0);
    expect(result.status).toBe("open");
    expect(result.openingBalance).toBe(200);
  });

  it("throws if the user already has an open session", async () => {
    const db = getDb();
    const user = await insertTestUser();
    await financeService.openSession(db, {
      userId: user.id,
      openingBalance: 100,
    });

    await expect(
      financeService.openSession(db, { userId: user.id, openingBalance: 50 }),
    ).rejects.toThrow("El usuario ya tiene una sesión de caja abierta");
  });
});

describe("financeService.getActiveSession", () => {
  it("returns the open session for a user", async () => {
    const db = getDb();
    const user = await insertTestUser();
    await insertTestSession(user.id, 150);

    const session = await financeService.getActiveSession(db, user.id);
    expect(session).not.toBeNull();
    expect(session!.userId).toBe(user.id);
    expect(session!.status).toBe("open");
  });

  it("returns null when the user has no open session", async () => {
    const db = getDb();
    const user = await insertTestUser();
    const session = await financeService.getActiveSession(db, user.id);
    expect(session).toBeNull();
  });
});

describe("financeService.closeSession", () => {
  it("closes the session and calculates the difference correctly", async () => {
    const db = getDb();
    const user = await insertTestUser();
    const session = await insertTestSession(user.id, 100);

    const updated = await financeService.closeSession(db, {
      sessionId: session.id,
      actualBalance: 120,
    });

    expect(updated.status).toBe("closed");
    expect(updated.actualBalance).toBe(120);
    expect(updated.difference).toBe(20);
    expect(updated.closedAt).not.toBeNull();
  });

  it("throws when the session does not exist", async () => {
    const db = getDb();
    await expect(
      financeService.closeSession(db, { sessionId: 99999, actualBalance: 0 }),
    ).rejects.toThrow("Sesión de caja no encontrada");
  });

  it("refuses to close a session twice", async () => {
    const db = getDb();
    const user = await insertTestUser();
    const session = await insertTestSession(user.id, 100);
    await financeService.closeSession(db, {
      sessionId: session.id,
      actualBalance: 100,
    });
    await expect(
      financeService.closeSession(db, {
        sessionId: session.id,
        actualBalance: 0,
      }),
    ).rejects.toThrow("La caja ya está cerrada");
  });
});

describe("financeService.addTransaction", () => {
  it("increases expectedBalance on ingreso", async () => {
    const db = getDb();
    const user = await insertTestUser();
    const session = await insertTestSession(user.id, 100);

    await financeService.addTransaction(db, {
      sessionId: session.id,
      type: "ingreso",
      amount: 50,
      reason: "Extra cash",
    });

    const [updated] = await db
      .select({ expectedBalance: schema.financeCashSessions.expectedBalance })
      .from(schema.financeCashSessions)
      .where(eq(schema.financeCashSessions.id, session.id));
    expect(updated.expectedBalance).toBe(150);
  });

  it("decreases expectedBalance on egreso", async () => {
    const db = getDb();
    const user = await insertTestUser();
    const session = await insertTestSession(user.id, 100);

    await financeService.addTransaction(db, {
      sessionId: session.id,
      type: "egreso",
      amount: 30,
      reason: "Expense",
    });

    const [updated] = await db
      .select({ expectedBalance: schema.financeCashSessions.expectedBalance })
      .from(schema.financeCashSessions)
      .where(eq(schema.financeCashSessions.id, session.id));
    expect(updated.expectedBalance).toBe(70);
  });

  it("returns transaction details on success", async () => {
    const db = getDb();
    const user = await insertTestUser();
    const session = await insertTestSession(user.id, 100);

    const result = await financeService.addTransaction(db, {
      sessionId: session.id,
      type: "ingreso",
      amount: 25,
      reason: "Test ingreso",
    });

    expect(result.success).toBe(true);
    expect(result.transactionId).toBeGreaterThan(0);
    expect(result.type).toBe("ingreso");
    expect(result.amount).toBe(25);
    expect(result.reason).toBe("Test ingreso");
  });

  it("throws when the session is not open", async () => {
    const db = getDb();
    const user = await insertTestUser();
    const session = await insertTestSession(user.id, 100);
    await financeService.closeSession(db, {
      sessionId: session.id,
      actualBalance: 100,
    });

    await expect(
      financeService.addTransaction(db, {
        sessionId: session.id,
        type: "ingreso",
        amount: 10,
        reason: "Test",
      }),
    ).rejects.toThrow("La caja ya está cerrada");
  });

  it("refuses an egreso larger than the cash in the drawer", async () => {
    const db = getDb();
    const user = await insertTestUser();
    const session = await insertTestSession(user.id, 100);
    await expect(
      financeService.addTransaction(db, {
        sessionId: session.id,
        type: "egreso",
        amount: 150,
        reason: "Retiro",
      }),
    ).rejects.toThrow("suficiente efectivo");
  });
});

describe("financeService.createReconciliation", () => {
  it("compares the count against the drawer balance when no sales exist", async () => {
    const db = getDb();
    const user = await insertTestUser();
    const session = await insertTestSession(user.id, 100);

    const result = await financeService.createReconciliation(db, {
      sessionId: session.id,
      countedCash: 80,
      countedYape: 20,
      countedCard: 0,
    });

    expect(result.success).toBe(true);
    expect(result.reconciliationId).toBeGreaterThan(0);
    // The drawer should hold the S/ 100 float.
    expect(result.system.cash).toBe(100);
    expect(result.system.yape).toBe(0);
    expect(result.counted.cash).toBe(80);
    expect(result.difference.cash).toBe(-20); // counted - system
  });

  it("throws when the session does not exist", async () => {
    const db = getDb();
    await expect(
      financeService.createReconciliation(db, {
        sessionId: 99999,
        countedCash: 0,
        countedYape: 0,
        countedCard: 0,
      }),
    ).rejects.toThrow("Sesión 99999 no encontrada");
  });
});

describe("financeService.getSessions", () => {
  it("returns an array (empty when no sessions exist)", async () => {
    const db = getDb();
    const sessions = await financeService.getSessions(db);
    expect(Array.isArray(sessions)).toBe(true);
  });

  it("returns sessions with user names joined", async () => {
    const db = getDb();
    const user = await insertTestUser({ fullName: "Ana García" });
    await insertTestSession(user.id, 200);

    const sessions = await financeService.getSessions(db);
    expect(sessions).toHaveLength(1);
    expect(sessions[0].userName).toBe("Ana García");
    expect(sessions[0].openingBalance).toBe(200);
  });
});

describe("cash count per session (B3/B4)", () => {
  async function sell(userId: number, variantId: number, kind: string) {
    const methods = await salesService.getPaymentMethods(getDb());
    const method = methods.find((m) => m.kind === kind)!;
    return salesService.processSale(getDb(), {
      userId,
      items: [{ variantId, quantity: 1 }],
      payments: [{ methodId: method.id, amount: 50, reference: "OP-1" }],
    });
  }

  it("only counts the session's own sales, grouped by payment kind", async () => {
    const db = getDb();
    const ana = await insertTestUser({ email: "ana@x.com", role: "seller" });
    const eva = await insertTestUser({ email: "eva@x.com", role: "seller" });
    const anaSession = await insertTestSession(ana.id, 100);
    await insertTestSession(eva.id, 100);
    const { variant } = await insertTestVariant(10);
    await sell(ana.id, variant.id, "cash");
    await sell(ana.id, variant.id, "yape");
    await sell(eva.id, variant.id, "cash");
    await sell(eva.id, variant.id, "card");
    // Renaming a method must not break the count.
    await db
      .update(schema.salesPaymentMethods)
      .set({ name: "Yape" })
      .where(eq(schema.salesPaymentMethods.kind, "yape"));

    const result = await financeService.createReconciliation(db, {
      sessionId: anaSession.id,
      countedCash: 150,
      countedYape: 50,
      countedCard: 0,
    });
    expect(result.system).toEqual({ cash: 150, yape: 50, card: 0 });
    expect(result.difference).toEqual({ cash: 0, yape: 0, card: 0 });
  });

  it("reports the session detail with sales totals and movements", async () => {
    const db = getDb();
    const ana = await insertTestUser({ role: "seller" });
    const session = await insertTestSession(ana.id, 100);
    const { variant } = await insertTestVariant(10);
    await sell(ana.id, variant.id, "cash");
    await financeService.addTransaction(db, {
      sessionId: session.id,
      type: "egreso",
      amount: 20,
      reason: "Taxi",
    });
    const detail = await financeService.getSessionDetail(db, session.id);
    expect(detail.session.expectedBalance).toBe(130);
    expect(detail.sales).toEqual({ count: 1, total: 50 });
    expect(detail.totals.cash).toBe(50);
    expect(detail.transactions).toHaveLength(1);
    expect(detail.lastCount).toBeNull();
  });
});
