import type { DB } from '../../db/config'
import * as schema from '../../db/schema'
import { eq, sql } from 'drizzle-orm'

export const salesService = {
  getPaymentMethods: async (db: DB) => {
    return db.select({
      id: schema.salesPaymentMethods.id,
      name: schema.salesPaymentMethods.name,
      requiresReference: schema.salesPaymentMethods.requiresReference,
    })
    .from(schema.salesPaymentMethods)
    .where(eq(schema.salesPaymentMethods.isActive, true))
    .orderBy(schema.salesPaymentMethods.id)
  },

  processSale: async (db: DB, data: any) => {
    try {
      const [order] = await db.insert(schema.salesOrders).values({
        userId: data.userId,
        subtotal: data.subtotal,
        discount: data.discount ?? 0,
        total: data.total,
        notes: data.notes ?? null,
        status: 'COMPLETED',
      }).returning()

      for (const item of data.items) {
        await db.insert(schema.salesOrderItems).values({
          orderId: order.id,
          variantId: item.variantId,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          totalPrice: item.totalPrice,
        })
        await db.update(schema.inventoryProductVariants)
          .set({ stock: sql`stock - ${item.quantity}` })
          .where(eq(schema.inventoryProductVariants.id, item.variantId))
        await db.insert(schema.inventoryStockMovements).values({
          variantId: item.variantId,
          userId: data.userId,
          type: 'SALE',
          quantity: -item.quantity,
          unitPrice: item.unitPrice,
          referenceId: order.id,
          notes: 'Venta realizada',
        })
      }

      for (const payment of data.payments) {
        await db.insert(schema.salesPayments).values({
          orderId: order.id,
          methodId: payment.methodId,
          amount: payment.amount,
          reference: payment.reference ?? null,
        })
      }

      return { success: true, orderId: order.id }
    } catch (error: any) {
      return { success: false, error: error.message }
    }
  },
}
