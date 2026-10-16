import type { DB } from "../../db/connection";
import * as schema from "../../db/schema";
import { eq, isNull, sql } from "drizzle-orm";

type VariantInput = {
  barcode: string;
  size: string;
  price: number;
  sku?: string;
  color?: string;
  cost?: number;
  stock?: number;
};
type ProductInput = {
  name: string;
  description?: string;
  originId?: number;
  category?: string;
  imageUrl?: string;
  variants?: VariantInput[];
};
type StockInput = {
  variantId: number;
  userId?: number;
  quantityChange: number;
  reason?: string;
};
type ProductUpdate = Partial<
  Pick<
    typeof schema.inventoryProducts.$inferInsert,
    "name" | "description" | "originId" | "category" | "imageUrl"
  >
>;

export const inventoryService = {
  getInventory: async (db: DB) => {
    const products = await db
      .select({
        id: schema.inventoryProducts.id,
        name: schema.inventoryProducts.name,
        description: schema.inventoryProducts.description,
        originId: schema.inventoryProducts.originId,
        originName: schema.inventoryOrigins.name,
        category: schema.inventoryProducts.category,
        imageUrl: schema.inventoryProducts.imageUrl,
        createdAt: schema.inventoryProducts.createdAt,
      })
      .from(schema.inventoryProducts)
      .leftJoin(
        schema.inventoryOrigins,
        eq(schema.inventoryProducts.originId, schema.inventoryOrigins.id),
      )
      .where(isNull(schema.inventoryProducts.deletedAt))
      .orderBy(sql`${schema.inventoryProducts.createdAt} DESC`);

    return Promise.all(
      products.map(async (p) => {
        const variants = await db
          .select()
          .from(schema.inventoryProductVariants)
          .where(eq(schema.inventoryProductVariants.productId, p.id));
        return {
          ...p,
          totalStock: variants.reduce((s, v) => s + v.stock, 0),
          variants,
        };
      }),
    );
  },

  createProduct: async (db: DB, data: ProductInput) => {
    return db.transaction(async (tx) => {
      const [product] = await tx
        .insert(schema.inventoryProducts)
        .values({
          name: data.name,
          description: data.description ?? null,
          originId: data.originId ?? null,
          category: data.category ?? null,
          imageUrl: data.imageUrl ?? null,
        })
        .returning();

      if (data.variants?.length) {
        await tx.insert(schema.inventoryProductVariants).values(
          data.variants.map((v) => ({
            productId: product.id,
            sku: v.sku ?? null,
            barcode: v.barcode,
            size: v.size,
            color: v.color ?? null,
            price: v.price,
            cost: v.cost ?? 0,
            stock: v.stock ?? 0,
          })),
        );
      }
      return { success: true, productId: product.id };
    });
  },

  adjustStock: async (db: DB, data: StockInput) => {
    return db.transaction(async (tx) => {
      const [variant] = await tx
        .select({ stock: schema.inventoryProductVariants.stock })
        .from(schema.inventoryProductVariants)
        .where(eq(schema.inventoryProductVariants.id, data.variantId));

      if (!variant) throw new Error("Variante no encontrada");

      const newStock = variant.stock + data.quantityChange;
      await tx
        .update(schema.inventoryProductVariants)
        .set({ stock: newStock })
        .where(eq(schema.inventoryProductVariants.id, data.variantId));

      await tx.insert(schema.inventoryAdjustments).values({
        variantId: data.variantId,
        userId: data.userId ?? null,
        quantityChange: data.quantityChange,
        reason: data.reason,
      });
      return { success: true, newStock };
    });
  },

  getOrigins: async (db: DB) => {
    return db
      .select({
        id: schema.inventoryOrigins.id,
        name: schema.inventoryOrigins.name,
      })
      .from(schema.inventoryOrigins)
      .orderBy(schema.inventoryOrigins.name);
  },

  updateProduct: async (db: DB, id: string, data: ProductUpdate) => {
    const updates: ProductUpdate & { updatedAt?: Date } = {};
    if (data.name !== undefined) updates.name = data.name;
    if (data.description !== undefined) updates.description = data.description;
    if (data.originId !== undefined) updates.originId = data.originId;
    if (data.category !== undefined) updates.category = data.category;
    if (data.imageUrl !== undefined) updates.imageUrl = data.imageUrl;
    updates.updatedAt = new Date();
    const [product] = await db
      .update(schema.inventoryProducts)
      .set(updates)
      .where(eq(schema.inventoryProducts.id, parseInt(id)))
      .returning();
    return product;
  },

  deleteProduct: async (db: DB, id: string) => {
    const [product] = await db
      .update(schema.inventoryProducts)
      .set({ deletedAt: new Date() })
      .where(eq(schema.inventoryProducts.id, parseInt(id)))
      .returning({ id: schema.inventoryProducts.id });
    return product;
  },
};
