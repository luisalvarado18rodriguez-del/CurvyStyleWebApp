import type { DB } from "../../db/connection";
import * as schema from "../../db/schema";
import { eq, sql } from "drizzle-orm";

type SaleItem = {
  variantId: number;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
};
type SalePayment = { methodId: number; amount: number; reference?: string };
type SaleInput = {
  userId: number;
  subtotal: number;
  discount?: number;
  total: number;
  notes?: string;
  items: SaleItem[];
  payments: SalePayment[];
};
type Transaction = Parameters<Parameters<DB["transaction"]>[0]>[0];

async function addItems(
  tx: Transaction,
  orderId: number,
  userId: number,
  items: SaleItem[],
): Promise<void> {
  for (const item of items) {
    await tx.insert(schema.salesOrderItems).values({
      orderId,
      variantId: item.variantId,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      totalPrice: item.totalPrice,
    });
    await tx
      .update(schema.inventoryProductVariants)
      .set({ stock: sql`stock - ${item.quantity}` })
      .where(eq(schema.inventoryProductVariants.id, item.variantId));
    await tx.insert(schema.inventoryStockMovements).values({
      variantId: item.variantId,
      userId,
      type: "SALE",
      quantity: -item.quantity,
      unitPrice: item.unitPrice,
      referenceId: orderId,
      notes: "Venta realizada",
    });
  }
}

async function addPayments(
  tx: Transaction,
  orderId: number,
  payments: SalePayment[],
): Promise<void> {
  for (const payment of payments) {
    await tx.insert(schema.salesPayments).values({
      orderId,
      methodId: payment.methodId,
      amount: payment.amount,
      reference: payment.reference ?? null,
    });
  }
}

export const salesService = {
  getPaymentMethods: async (db: DB) => {
    return db
      .select({
        id: schema.salesPaymentMethods.id,
        name: schema.salesPaymentMethods.name,
        requiresReference: schema.salesPaymentMethods.requiresReference,
      })
      .from(schema.salesPaymentMethods)
      .where(eq(schema.salesPaymentMethods.isActive, true))
      .orderBy(schema.salesPaymentMethods.id);
  },

  processSale: async (
    db: DB,
    data: SaleInput,
  ): Promise<{ success: boolean; orderId?: number; error?: string }> => {
    try {
      return await db.transaction(async (tx) => {
        const [order] = await tx
          .insert(schema.salesOrders)
          .values({
            userId: data.userId,
            subtotal: data.subtotal,
            discount: data.discount ?? 0,
            total: data.total,
            notes: data.notes ?? null,
            status: "COMPLETED",
          })
          .returning();

        await addItems(tx, order.id, data.userId, data.items);
        await addPayments(tx, order.id, data.payments);
        return { success: true as const, orderId: order.id };
      });
    } catch (error: unknown) {
      return {
        success: false as const,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  },
};
