import { describe, it, expect, beforeAll, afterEach, afterAll } from "bun:test";
import { eq, sql } from "drizzle-orm";
import { salesService } from "../../modules/sales/sales.service";
import * as schema from "../../db/schema";
import {
  applySchema,
  applySeed,
  clearData,
  disposeTestDb,
  getDb,
  insertTestSession,
  insertTestUser,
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

async function methodsByKind() {
  const methods = await salesService.getPaymentMethods(getDb());
  const byKind = (kind: string) => methods.find((m) => m.kind === kind)!;
  return { cash: byKind("cash"), yape: byKind("yape"), card: byKind("card") };
}

// A seller with an open cash session and one variant priced at S/ 50.
async function seller(stock = 10, openingBalance = 100) {
  const user = await insertTestUser({ role: "seller" });
  const session = await insertTestSession(user.id, openingBalance);
  const { product, variant } = await insertTestVariant(stock);
  return { user, session, product, variant, ...(await methodsByKind()) };
}

async function stockOf(variantId: number) {
  const [row] = await getDb()
    .select({ stock: schema.inventoryProductVariants.stock })
    .from(schema.inventoryProductVariants)
    .where(eq(schema.inventoryProductVariants.id, variantId));
  return row.stock;
}

async function expectedBalanceOf(sessionId: number) {
  const [row] = await getDb()
    .select({ expected: schema.financeCashSessions.expectedBalance })
    .from(schema.financeCashSessions)
    .where(eq(schema.financeCashSessions.id, sessionId));
  return row.expected;
}

describe("salesService.getPaymentMethods", () => {
  it("returns all active payment methods in order, with their kind", async () => {
    const methods = await salesService.getPaymentMethods(getDb());
    expect(methods.map((m) => m.kind)).toEqual(["cash", "yape", "card"]);
  });

  it("excludes inactive payment methods", async () => {
    const db = getDb();
    await db
      .insert(schema.salesPaymentMethods)
      .values({ name: "Inactive", isActive: false });
    const methods = await salesService.getPaymentMethods(db);
    expect(methods.find((m) => m.name === "Inactive")).toBeUndefined();
  });
});

describe("salesService.processSale", () => {
  it("prices the sale from the database and links it to the open cash session", async () => {
    const { user, session, variant, cash } = await seller();
    const result = await salesService.processSale(getDb(), {
      userId: user.id,
      items: [{ variantId: variant.id, quantity: 2 }],
      payments: [{ methodId: cash.id, amount: 100 }],
    });
    expect(result).toMatchObject({ success: true, total: 100, subtotal: 100 });
    const [order] = await getDb()
      .select()
      .from(schema.salesOrders)
      .where(eq(schema.salesOrders.id, result.orderId));
    expect(order.cashSessionId).toBe(session.id);
    const [item] = await getDb()
      .select()
      .from(schema.salesOrderItems)
      .where(eq(schema.salesOrderItems.orderId, result.orderId));
    expect(item).toMatchObject({ unitPrice: 50, totalPrice: 100 });
  });

  it("ignores prices and totals sent by the client", async () => {
    const { user, variant, cash } = await seller();
    const tampered = {
      userId: user.id,
      items: [{ variantId: variant.id, quantity: 1, unitPrice: 1 }],
      payments: [{ methodId: cash.id, amount: 1 }],
      total: 1,
    };
    await expect(salesService.processSale(getDb(), tampered)).rejects.toThrow(
      "el total es S/ 50.00",
    );
    expect(await stockOf(variant.id)).toBe(10);
  });

  it("decrements stock and writes a SALE movement per item", async () => {
    const { user, variant, cash } = await seller();
    const result = await salesService.processSale(getDb(), {
      userId: user.id,
      items: [
        { variantId: variant.id, quantity: 1 },
        { variantId: variant.id, quantity: 2 },
      ],
      payments: [{ methodId: cash.id, amount: 150 }],
    });
    expect(await stockOf(variant.id)).toBe(7);
    const movements = await getDb()
      .select()
      .from(schema.inventoryStockMovements)
      .where(eq(schema.inventoryStockMovements.referenceId, result.orderId));
    expect(movements).toHaveLength(1);
    expect(movements[0]).toMatchObject({ type: "SALE", quantity: -3 });
  });

  it("adds only cash payments to the session's expected balance", async () => {
    const { user, session, variant, cash, yape } = await seller(10, 100);
    await salesService.processSale(getDb(), {
      userId: user.id,
      items: [{ variantId: variant.id, quantity: 2 }],
      payments: [
        { methodId: cash.id, amount: 30 },
        { methodId: yape.id, amount: 70, reference: "OP-123" },
      ],
    });
    expect(await expectedBalanceOf(session.id)).toBe(130);
  });

  it("applies a discount up to the subtotal", async () => {
    const { user, variant, card } = await seller();
    const result = await salesService.processSale(getDb(), {
      userId: user.id,
      items: [{ variantId: variant.id, quantity: 1 }],
      payments: [{ methodId: card.id, amount: 45, reference: "V-1" }],
      discount: 5,
    });
    expect(result).toMatchObject({ subtotal: 50, discount: 5, total: 45 });
    await expect(
      salesService.processSale(getDb(), {
        userId: user.id,
        items: [{ variantId: variant.id, quantity: 1 }],
        payments: [{ methodId: card.id, amount: 1, reference: "V-2" }],
        discount: 60,
      }),
    ).rejects.toThrow("descuento");
  });

  it("rejects a sale without an open cash session", async () => {
    const user = await insertTestUser({ role: "seller" });
    const { variant } = await insertTestVariant(10);
    const { cash } = await methodsByKind();
    await expect(
      salesService.processSale(getDb(), {
        userId: user.id,
        items: [{ variantId: variant.id, quantity: 1 }],
        payments: [{ methodId: cash.id, amount: 50 }],
      }),
    ).rejects.toThrow("Abre tu caja");
    expect(await stockOf(variant.id)).toBe(10);
  });

  it("rejects more units than in stock and writes nothing", async () => {
    const { user, session, variant, cash } = await seller(1);
    await expect(
      salesService.processSale(getDb(), {
        userId: user.id,
        items: [{ variantId: variant.id, quantity: 3 }],
        payments: [{ methodId: cash.id, amount: 150 }],
      }),
    ).rejects.toThrow("Stock insuficiente");
    expect(await stockOf(variant.id)).toBe(1);
    expect(await getDb().select().from(schema.salesOrders)).toHaveLength(0);
    expect(await expectedBalanceOf(session.id)).toBe(100);
  });

  it("rejects zero or negative quantities", async () => {
    const { user, variant, cash } = await seller();
    for (const quantity of [0, -5, 1.5])
      await expect(
        salesService.processSale(getDb(), {
          userId: user.id,
          items: [{ variantId: variant.id, quantity }],
          payments: [{ methodId: cash.id, amount: 50 }],
        }),
      ).rejects.toThrow("entero mayor a 0");
    expect(await stockOf(variant.id)).toBe(10);
  });

  it("rejects payments that do not add up to the total", async () => {
    const { user, variant, cash } = await seller();
    await expect(
      salesService.processSale(getDb(), {
        userId: user.id,
        items: [{ variantId: variant.id, quantity: 1 }],
        payments: [{ methodId: cash.id, amount: 60 }],
      }),
    ).rejects.toThrow("Los pagos suman S/ 60.00");
    expect(await stockOf(variant.id)).toBe(10);
  });

  it("requires a reference for methods that need one", async () => {
    const { user, variant, yape } = await seller();
    await expect(
      salesService.processSale(getDb(), {
        userId: user.id,
        items: [{ variantId: variant.id, quantity: 1 }],
        payments: [{ methodId: yape.id, amount: 50, reference: "  " }],
      }),
    ).rejects.toThrow("número de operación");
  });

  it("rejects unknown, inactive or deleted products", async () => {
    const { user, product, variant, cash } = await seller();
    const sell = (variantId: number) =>
      salesService.processSale(getDb(), {
        userId: user.id,
        items: [{ variantId, quantity: 1 }],
        payments: [{ methodId: cash.id, amount: 50 }],
      });
    await expect(sell(99999)).rejects.toThrow("no disponible");
    await getDb()
      .update(schema.inventoryProducts)
      .set({ deletedAt: new Date() })
      .where(eq(schema.inventoryProducts.id, product.id));
    await expect(sell(variant.id)).rejects.toThrow("no disponible");
    expect(await getDb().select().from(schema.salesOrders)).toHaveLength(0);
  });

  it("sells the last unit only once under concurrency", async () => {
    const { user, variant, cash } = await seller(1);
    const other = await insertTestUser({
      email: "otra@curvystyle.com",
      role: "seller",
    });
    await insertTestSession(other.id, 0);
    const results = await Promise.allSettled(
      [user.id, other.id].map((userId) =>
        salesService.processSale(getDb(), {
          userId,
          items: [{ variantId: variant.id, quantity: 1 }],
          payments: [{ methodId: cash.id, amount: 50 }],
        }),
      ),
    );
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(await stockOf(variant.id)).toBe(0);
  });
});

describe("salesService.getSummary", () => {
  it("counts days in the store's time zone, not the database server's", async () => {
    const [row] = await getDb().execute<{ tz: string }>(
      sql`SELECT current_setting('TimeZone') AS tz`,
    );
    expect(row.tz).toBe(process.env.TZ ?? "America/Lima");
  });

  it("adds up today's sales, payment kinds, low stock and the open cash", async () => {
    const { user, session, variant, cash, yape } = await seller(3, 100);
    const other = await insertTestUser({ email: "eva@x.com", role: "seller" });
    await insertTestSession(other.id, 0);
    await salesService.processSale(getDb(), {
      userId: user.id,
      items: [{ variantId: variant.id, quantity: 2 }],
      payments: [
        { methodId: cash.id, amount: 60 },
        { methodId: yape.id, amount: 40, reference: "OP" },
      ],
    });
    await salesService.processSale(getDb(), {
      userId: other.id,
      items: [{ variantId: variant.id, quantity: 1 }],
      payments: [{ methodId: cash.id, amount: 50 }],
    });

    const mine = await salesService.getSummary(getDb(), {
      userId: user.id,
      viewerId: user.id,
    });
    expect(mine.today).toEqual({
      orders: 1,
      total: 100,
      units: 2,
      byMethod: { cash: 60, yape: 40, card: 0, other: 0 },
    });
    expect(mine.recent).toHaveLength(1);
    expect(mine.recent[0].methods.sort()).toEqual(["Efectivo", "Yape/Plin"]);
    expect(mine.cashSession?.id).toBe(session.id);
    expect(mine.lowStock).toEqual([
      expect.objectContaining({ variantId: variant.id, stock: 0 }),
    ]);

    const store = await salesService.getSummary(getDb(), { viewerId: user.id });
    expect(store.today.orders).toBe(2);
    expect(store.today.total).toBe(150);
  });
});
