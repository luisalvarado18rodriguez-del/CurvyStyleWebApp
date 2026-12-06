import type { DB } from "../../db/connection";
import * as schema from "../../db/schema";
import { and, eq, sql } from "drizzle-orm";
import type { DayRange } from "../../core/day-range";

export const historyService = {
  // Newest first; with a range, only the movements of those days (store TZ).
  getMovements: async (db: DB, range?: DayRange) => {
    const movements = schema.inventoryStockMovements;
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
      .where(
        range
          ? and(
              sql`${movements.createdAt} >= ${range.from}::date`,
              sql`${movements.createdAt} < ${range.to}::date + 1`,
            )
          : undefined,
      )
      .orderBy(sql`${movements.createdAt} DESC`)
      .limit(range ? 5000 : 500);
  },
};
