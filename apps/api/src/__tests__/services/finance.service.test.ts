import { describe, it, expect, beforeAll, afterEach, afterAll } from "bun:test";
import { eq } from "drizzle-orm";
import { financeService } from "../../modules/finance/finance.service";
import * as schema from "../../db/schema";
import {
  applySchema,
  applySeed,
  clearData,
  disposeTestDb,
  getDb,
  insertTestUser,
  insertTestSession,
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
    ).rejects.toThrow("Sesión no encontrada");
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
    ).rejects.toThrow(`La sesión de caja con ID ${session.id} no está abierta`);
  });
});

describe("financeService.createReconciliation", () => {
  it("creates a reconciliation and returns system totals of 0 when no sales exist", async () => {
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
    expect(result.system.cash).toBe(0);
    expect(result.system.yape).toBe(0);
    expect(result.counted.cash).toBe(80);
    expect(result.difference.cash).toBe(80); // counted - system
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
