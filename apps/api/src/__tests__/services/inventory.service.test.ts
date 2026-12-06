import { describe, it, expect, beforeAll, afterEach, afterAll } from "bun:test";
import { eq } from "drizzle-orm";
import { historyService } from "../../modules/history/history.service";
import { inventoryService } from "../../modules/inventory/inventory.service";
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

describe("inventoryService.getInventory", () => {
  it("returns an empty array when there are no products", async () => {
    const db = getDb();
    const result = await inventoryService.getInventory(db);
    expect(Array.isArray(result)).toBe(true);
    expect(result.length).toBe(0);
  });

  it("returns products with variants and totalStock", async () => {
    const db = getDb();
    const { product } = await insertTestVariant(5);
    const result = await inventoryService.getInventory(db);
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe(product.id);
    expect(result[0].totalStock).toBe(5);
    expect(result[0].variants).toHaveLength(1);
  });

  it("excludes soft-deleted products", async () => {
    const db = getDb();
    const { product } = await insertTestVariant(10);
    await inventoryService.deleteProduct(db, product.id);
    const result = await inventoryService.getInventory(db);
    expect(result).toHaveLength(0);
  });
});

describe("inventoryService.createProduct", () => {
  it("creates a product without variants", async () => {
    const db = getDb();
    const result = await inventoryService.createProduct(db, {
      name: "Camiseta Básica",
    });
    expect(result.success).toBe(true);
    expect(result.productId).toBeGreaterThan(0);
  });

  it("creates a product with variants", async () => {
    const db = getDb();
    const result = await inventoryService.createProduct(db, {
      name: "Pantalón",
      variants: [
        { barcode: "BC-001", size: "S", price: 80, cost: 40, stock: 10 },
        { barcode: "BC-002", size: "M", price: 80, cost: 40, stock: 15 },
      ],
    });
    expect(result.success).toBe(true);

    const variants = await db
      .select()
      .from(schema.inventoryProductVariants)
      .where(eq(schema.inventoryProductVariants.productId, result.productId));
    expect(variants).toHaveLength(2);
    expect(variants.reduce((s, v) => s + v.stock, 0)).toBe(25);
  });
});

describe("inventoryService.updateProduct", () => {
  it("updates the product name and category", async () => {
    const db = getDb();
    const { product } = await insertTestVariant();
    const updated = await inventoryService.updateProduct(db, product.id, {
      name: "Nombre Actualizado",
      category: "Ropa",
    });
    expect(updated.name).toBe("Nombre Actualizado");
    expect(updated.category).toBe("Ropa");
  });
});

describe("inventoryService.deleteProduct", () => {
  it("soft-deletes a product (sets deletedAt)", async () => {
    const db = getDb();
    const { product } = await insertTestVariant();
    await inventoryService.deleteProduct(db, product.id);

    const [row] = await db
      .select({ deletedAt: schema.inventoryProducts.deletedAt })
      .from(schema.inventoryProducts)
      .where(eq(schema.inventoryProducts.id, product.id));
    expect(row.deletedAt).not.toBeNull();
  });

  it("does not physically remove the row", async () => {
    const db = getDb();
    const { product } = await insertTestVariant();
    await inventoryService.deleteProduct(db, product.id);

    const rows = await db
      .select()
      .from(schema.inventoryProducts)
      .where(eq(schema.inventoryProducts.id, product.id));
    expect(rows).toHaveLength(1);
  });
});

describe("inventoryService.adjustStock", () => {
  it("increases stock and records an adjustment", async () => {
    const db = getDb();
    const user = await insertTestUser();
    const { variant } = await insertTestVariant(10);

    const result = await inventoryService.adjustStock(db, {
      variantId: variant.id,
      userId: user.id,
      quantityChange: 5,
      reason: "Reposición",
    });

    expect(result.success).toBe(true);
    expect(result.newStock).toBe(15);
  });

  it("decreases stock correctly", async () => {
    const db = getDb();
    const user = await insertTestUser();
    const { variant } = await insertTestVariant(10);

    const result = await inventoryService.adjustStock(db, {
      variantId: variant.id,
      userId: user.id,
      quantityChange: -3,
      reason: "Pérdida",
    });

    expect(result.newStock).toBe(7);
  });

  it("creates an adjustment record in inventory_adjustments", async () => {
    const db = getDb();
    const user = await insertTestUser();
    const { variant } = await insertTestVariant(10);

    await inventoryService.adjustStock(db, {
      variantId: variant.id,
      userId: user.id,
      quantityChange: 5,
      reason: "Reposición manual",
    });

    const adjustments = await db
      .select()
      .from(schema.inventoryAdjustments)
      .where(eq(schema.inventoryAdjustments.variantId, variant.id));
    expect(adjustments).toHaveLength(1);
    expect(adjustments[0].quantityChange).toBe(5);
    expect(adjustments[0].reason).toBe("Reposición manual");
  });

  it("throws when variantId does not exist", async () => {
    const db = getDb();
    await expect(
      inventoryService.adjustStock(db, {
        variantId: 99999,
        quantityChange: 1,
        reason: "Test",
      }),
    ).rejects.toThrow("Variante no encontrada");
  });
});

describe("inventoryService.getOrigins", () => {
  it("returns an empty array when no origins exist", async () => {
    const db = getDb();
    const origins = await inventoryService.getOrigins(db);
    expect(Array.isArray(origins)).toBe(true);
    expect(origins.length).toBe(0);
  });

  it("returns origins ordered by name", async () => {
    const db = getDb();
    await db
      .insert(schema.inventoryOrigins)
      .values([{ name: "Zara" }, { name: "Adidas" }]);
    const origins = await inventoryService.getOrigins(db);
    expect(origins[0].name).toBe("Adidas");
    expect(origins[1].name).toBe("Zara");
  });
});

async function variantRow(id: number) {
  const [row] = await getDb()
    .select()
    .from(schema.inventoryProductVariants)
    .where(eq(schema.inventoryProductVariants.id, id));
  return row;
}

describe("stock adjustments (A5/B2)", () => {
  it("records each adjustment as an ADJUSTMENT movement for the history", async () => {
    const db = getDb();
    const user = await insertTestUser();
    const { variant } = await insertTestVariant(10);
    await inventoryService.adjustStock(db, {
      variantId: variant.id,
      userId: user.id,
      quantityChange: -2,
      reason: "Merma",
    });
    const movements = await historyService.getMovements(db);
    expect(movements).toHaveLength(1);
    expect(movements[0]).toMatchObject({
      type: "ADJUSTMENT",
      quantity: -2,
      notes: "Merma",
      userName: user.fullName,
    });
  });

  it("never loses an update when adjustments run at the same time", async () => {
    const db = getDb();
    const { variant } = await insertTestVariant(6);
    const changes = [5, -1, 3, -2, 4, -1, 2, -3];
    await Promise.all(
      changes.map((quantityChange) =>
        inventoryService.adjustStock(db, {
          variantId: variant.id,
          quantityChange,
        }),
      ),
    );
    const total = changes.reduce((a, b) => a + b, 6);
    expect((await variantRow(variant.id)).stock).toBe(total);
  });

  it("refuses an adjustment that would leave negative stock", async () => {
    const db = getDb();
    const { variant } = await insertTestVariant(2);
    await expect(
      inventoryService.adjustStock(db, {
        variantId: variant.id,
        quantityChange: -3,
      }),
    ).rejects.toThrow("negativo");
    expect((await variantRow(variant.id)).stock).toBe(2);
  });

  it("records the initial stock of new variants", async () => {
    const db = getDb();
    await inventoryService.createProduct(db, {
      name: "Blusa",
      variants: [{ barcode: "B-1", size: "L", price: 60, stock: 4 }],
    });
    const movements = await historyService.getMovements(db);
    expect(movements).toHaveLength(1);
    expect(movements[0]).toMatchObject({ type: "INITIAL", quantity: 4 });
  });
});

describe("inventoryService.updateProduct variants (B1)", () => {
  it("edits, adds and deactivates variants without touching stock", async () => {
    const db = getDb();
    const { product, variant } = await insertTestVariant(7);
    await inventoryService.updateProduct(db, product.id, {
      name: "Vestido",
      variants: [
        {
          id: variant.id,
          barcode: "NEW-BC",
          size: "XL",
          price: 99,
          stock: 999,
        },
        { barcode: "ADD-1", size: "2XL", price: 120, stock: 3 },
      ],
    });
    const edited = await variantRow(variant.id);
    expect(edited).toMatchObject({
      barcode: "NEW-BC",
      size: "XL",
      price: 99,
      stock: 7,
      active: true,
    });
    const [listed] = await inventoryService.getInventory(db);
    expect(listed.variants.map((v) => v.size)).toEqual(["XL", "2XL"]);
    expect(listed.totalStock).toBe(10);

    await inventoryService.updateProduct(db, product.id, {
      variants: [{ id: variant.id, barcode: "NEW-BC", size: "XL", price: 99 }],
    });
    const [after] = await inventoryService.getInventory(db);
    expect(after.variants.map((v) => v.size)).toEqual(["XL"]);
  });

  it("rejects a variant id from another product", async () => {
    const db = getDb();
    const { product } = await insertTestVariant();
    const { variant: foreign } = await insertTestVariant();
    await expect(
      inventoryService.updateProduct(db, product.id, {
        variants: [{ id: foreign.id, barcode: "X", size: "M", price: 1 }],
      }),
    ).rejects.toThrow("no pertenece");
  });

  it("answers 404 for a missing product", async () => {
    await expect(
      inventoryService.updateProduct(getDb(), 99999, { name: "X" }),
    ).rejects.toThrow("Producto no encontrado");
  });
});

describe("stock difference reports (A3)", () => {
  it("keeps stock until an admin approves, then applies the reported difference", async () => {
    const db = getDb();
    const seller = await insertTestUser({
      email: "ana@x.com",
      fullName: "Ana",
      role: "seller",
    });
    const admin = await insertTestUser({
      email: "admin@x.com",
      fullName: "Fio",
    });
    const { variant } = await insertTestVariant(3);
    const report = await inventoryService.createReport(db, {
      variantId: variant.id,
      reportedBy: seller.id,
      countedStock: 2,
      reason: "No la encuentro",
    });
    expect(report.systemStock).toBe(3);
    expect((await variantRow(variant.id)).stock).toBe(3);

    // A sale between the report and the approval is not undone.
    await inventoryService.adjustStock(db, {
      variantId: variant.id,
      quantityChange: -1,
    });
    const reviewed = await inventoryService.reviewReport(db, {
      reportId: report.id,
      reviewerId: admin.id,
      action: "approve",
    });
    expect(reviewed.newStock).toBe(1);
    const [listed] = await inventoryService.getReports(db, {});
    expect(listed).toMatchObject({
      status: "approved",
      reportedByName: "Ana",
      reviewedByName: "Fio",
    });
    const [movement] = await historyService.getMovements(db);
    expect(movement.userName).toBe("Fio");
    expect(movement.notes).toContain("Ana");
    await expect(
      inventoryService.reviewReport(db, {
        reportId: report.id,
        reviewerId: admin.id,
        action: "reject",
      }),
    ).rejects.toThrow("ya fue revisado");
  });

  it("leaves stock unchanged when the report is rejected", async () => {
    const db = getDb();
    const seller = await insertTestUser({ role: "seller" });
    const { variant } = await insertTestVariant(3);
    const report = await inventoryService.createReport(db, {
      variantId: variant.id,
      reportedBy: seller.id,
      countedStock: 5,
      reason: "Hay de más",
    });
    await inventoryService.reviewReport(db, {
      reportId: report.id,
      reviewerId: seller.id,
      action: "reject",
    });
    expect((await variantRow(variant.id)).stock).toBe(3);
  });

  it("rejects a report that matches the system", async () => {
    const seller = await insertTestUser({ role: "seller" });
    const { variant } = await insertTestVariant(3);
    await expect(
      inventoryService.createReport(getDb(), {
        variantId: variant.id,
        reportedBy: seller.id,
        countedStock: 3,
        reason: "x",
      }),
    ).rejects.toThrow("no hay diferencia");
  });
});
