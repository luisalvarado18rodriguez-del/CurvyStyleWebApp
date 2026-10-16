import type { DB } from "../../db/connection";
import * as schema from "../../db/schema";
import { eq, sql } from "drizzle-orm";

export const historyService = {
  getMovements: async (db: DB) => {
    return db
      .select({
        id: schema.inventoryStockMovements.id,
        type: schema.inventoryStockMovements.type,
        quantity: schema.inventoryStockMovements.quantity,
        price: schema.inventoryStockMovements.unitPrice,
        notes: schema.inventoryStockMovements.notes,
        createdAt: schema.inventoryStockMovements.createdAt,
        productName: schema.inventoryProducts.name,
        size: schema.inventoryProductVariants.size,
        sku: schema.inventoryProductVariants.sku,
        userName: sql<string>`COALESCE(${schema.coreUsers.fullName}, 'Sistema')`,
      })
      .from(schema.inventoryStockMovements)
      .innerJoin(
        schema.inventoryProductVariants,
        eq(
          schema.inventoryStockMovements.variantId,
          schema.inventoryProductVariants.id,
        ),
      )
      .innerJoin(
        schema.inventoryProducts,
        eq(
          schema.inventoryProductVariants.productId,
          schema.inventoryProducts.id,
        ),
      )
      .leftJoin(
        schema.coreUsers,
        eq(schema.inventoryStockMovements.userId, schema.coreUsers.id),
      )
      .orderBy(sql`${schema.inventoryStockMovements.createdAt} DESC`)
      .limit(500);
  },
};
