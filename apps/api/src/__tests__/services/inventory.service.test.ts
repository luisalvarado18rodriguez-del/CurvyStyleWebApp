import { describe, it, expect, beforeAll, afterEach, afterAll } from "bun:test";
import { eq } from "drizzle-orm";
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
    await inventoryService.deleteProduct(db, String(product.id));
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
    const updated = await inventoryService.updateProduct(
      db,
      String(product.id),
      {
        name: "Nombre Actualizado",
        category: "Ropa",
      },
    );
    expect(updated.name).toBe("Nombre Actualizado");
    expect(updated.category).toBe("Ropa");
  });
});

describe("inventoryService.deleteProduct", () => {
  it("soft-deletes a product (sets deletedAt)", async () => {
    const db = getDb();
    const { product } = await insertTestVariant();
    await inventoryService.deleteProduct(db, String(product.id));

    const [row] = await db
      .select({ deletedAt: schema.inventoryProducts.deletedAt })
      .from(schema.inventoryProducts)
      .where(eq(schema.inventoryProducts.id, product.id));
    expect(row.deletedAt).not.toBeNull();
  });

  it("does not physically remove the row", async () => {
    const db = getDb();
    const { product } = await insertTestVariant();
    await inventoryService.deleteProduct(db, String(product.id));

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
