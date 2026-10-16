import { describe, it, expect, beforeAll, afterEach, afterAll } from "bun:test";
import { eq } from "drizzle-orm";
import { salesService } from "../../modules/sales/sales.service";
import * as schema from "../../db/schema";
import {
  applySchema,
  applySeed,
  clearData,
  disposeTestDb,
  getDb,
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

describe("salesService.getPaymentMethods", () => {
  it("returns all active payment methods in order", async () => {
    const db = getDb();
    const methods = await salesService.getPaymentMethods(db);
    expect(methods.length).toBe(3);
    expect(methods.every((m) => m.id && m.name)).toBe(true);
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
  it("creates an order and returns success with orderId", async () => {
    const db = getDb();
    const user = await insertTestUser();
    const { variant } = await insertTestVariant(10);
    const [method] = await salesService.getPaymentMethods(db);

    const result = await salesService.processSale(db, {
      userId: user.id,
      subtotal: 50,
      discount: 0,
      total: 50,
      items: [
        { variantId: variant.id, quantity: 1, unitPrice: 50, totalPrice: 50 },
      ],
      payments: [{ methodId: method.id, amount: 50 }],
    });

    expect(result.success).toBe(true);
    expect(result.orderId).toBeGreaterThan(0);
  });

  it("decrements variant stock by the quantity sold", async () => {
    const db = getDb();
    const user = await insertTestUser();
    const { variant } = await insertTestVariant(10);
    const [method] = await salesService.getPaymentMethods(db);

    await salesService.processSale(db, {
      userId: user.id,
      subtotal: 150,
      discount: 0,
      total: 150,
      items: [
        { variantId: variant.id, quantity: 3, unitPrice: 50, totalPrice: 150 },
      ],
      payments: [{ methodId: method.id, amount: 150 }],
    });

    const [updated] = await db
      .select({ stock: schema.inventoryProductVariants.stock })
      .from(schema.inventoryProductVariants)
      .where(eq(schema.inventoryProductVariants.id, variant.id));
    expect(updated.stock).toBe(7);
  });

  it("inserts a SALE stock movement with negative quantity", async () => {
    const db = getDb();
    const user = await insertTestUser();
    const { variant } = await insertTestVariant(10);
    const [method] = await salesService.getPaymentMethods(db);

    const result = await salesService.processSale(db, {
      userId: user.id,
      subtotal: 100,
      discount: 0,
      total: 100,
      items: [
        { variantId: variant.id, quantity: 2, unitPrice: 50, totalPrice: 100 },
      ],
      payments: [{ methodId: method.id, amount: 100 }],
    });

    const movements = await db
      .select()
      .from(schema.inventoryStockMovements)
      .where(eq(schema.inventoryStockMovements.referenceId, result.orderId!));
    expect(movements).toHaveLength(1);
    expect(movements[0].type).toBe("SALE");
    expect(movements[0].quantity).toBe(-2);
  });

  it("creates a payment record linked to the order", async () => {
    const db = getDb();
    const user = await insertTestUser();
    const { variant } = await insertTestVariant(10);
    const [method] = await salesService.getPaymentMethods(db);

    const result = await salesService.processSale(db, {
      userId: user.id,
      subtotal: 50,
      discount: 0,
      total: 50,
      items: [
        { variantId: variant.id, quantity: 1, unitPrice: 50, totalPrice: 50 },
      ],
      payments: [{ methodId: method.id, amount: 50, reference: "REF-001" }],
    });

    const payments = await db
      .select()
      .from(schema.salesPayments)
      .where(eq(schema.salesPayments.orderId, result.orderId!));
    expect(payments).toHaveLength(1);
    expect(payments[0].amount).toBe(50);
    expect(payments[0].reference).toBe("REF-001");
  });

  it("returns success:false when the variantId does not exist", async () => {
    const db = getDb();
    const user = await insertTestUser();
    const [method] = await salesService.getPaymentMethods(db);

    const result = await salesService.processSale(db, {
      userId: user.id,
      subtotal: 50,
      discount: 0,
      total: 50,
      items: [{ variantId: 99999, quantity: 1, unitPrice: 50, totalPrice: 50 }],
      payments: [{ methodId: method.id, amount: 50 }],
    });

    expect(result.success).toBe(false);
    expect(result.error).toBeDefined();
    expect(await db.select().from(schema.salesOrders)).toHaveLength(0);
  });
});
