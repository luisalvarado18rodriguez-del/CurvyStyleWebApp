import { and, eq, gte, inArray, isNull, sql } from "drizzle-orm";
import { badRequest, conflict, notFound } from "../../core/errors";
import { fromCents, toCents } from "../../core/money";
import type { DB } from "../../db/connection";
import * as schema from "../../db/schema";

export type SaleItemInput = { variantId: number; quantity: number };
export type SalePaymentInput = {
  methodId: number;
  amount: number;
  reference?: string;
};
// Prices, subtotals and totals are never taken from the client.
export type SaleInput = {
  userId: number;
  items: SaleItemInput[];
  payments: SalePaymentInput[];
  discount?: number;
  notes?: string;
};
type Transaction = Parameters<Parameters<DB["transaction"]>[0]>[0];
type PricedItem = {
  variantId: number;
  quantity: number;
  unitPrice: number;
  label: string;
};

// Repeated lines of the same variant are sold as one line.
function mergeItems(items: SaleItemInput[]): SaleItemInput[] {
  const byVariant = new Map<number, number>();
  for (const { variantId, quantity } of items)
    byVariant.set(variantId, (byVariant.get(variantId) ?? 0) + quantity);
  return [...byVariant].map(([variantId, quantity]) => ({
    variantId,
    quantity,
  }));
}

async function openCashSession(tx: Transaction, userId: number) {
  const [session] = await tx
    .select({ id: schema.financeCashSessions.id })
    .from(schema.financeCashSessions)
    .where(
      and(
        eq(schema.financeCashSessions.userId, userId),
        eq(schema.financeCashSessions.status, "open"),
      ),
    )
    .for("update");
  if (!session) throw conflict("Abre tu caja antes de registrar una venta");
  return session.id;
}

// Takes the stock and the price from the database in one guarded UPDATE, so
// two sales of the last unit cannot both succeed.
async function takeStock(
  tx: Transaction,
  items: SaleItemInput[],
): Promise<PricedItem[]> {
  const ids = items.map((item) => item.variantId);
  const rows = await tx
    .select({
      id: schema.inventoryProductVariants.id,
      size: schema.inventoryProductVariants.size,
      name: schema.inventoryProducts.name,
    })
    .from(schema.inventoryProductVariants)
    .innerJoin(
      schema.inventoryProducts,
      eq(
        schema.inventoryProductVariants.productId,
        schema.inventoryProducts.id,
      ),
    )
    .where(
      and(
        inArray(schema.inventoryProductVariants.id, ids),
        eq(schema.inventoryProductVariants.active, true),
        isNull(schema.inventoryProducts.deletedAt),
      ),
    );
  const labels = new Map(rows.map((r) => [r.id, `${r.name} (${r.size})`]));
  const priced: PricedItem[] = [];
  for (const item of items) {
    const label = labels.get(item.variantId);
    if (!label) throw notFound(`Producto ${item.variantId} no disponible`);
    const [updated] = await tx
      .update(schema.inventoryProductVariants)
      .set({
        stock: sql`${schema.inventoryProductVariants.stock} - ${item.quantity}`,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(schema.inventoryProductVariants.id, item.variantId),
          gte(schema.inventoryProductVariants.stock, item.quantity),
        ),
      )
      .returning({ price: schema.inventoryProductVariants.price });
    if (!updated) throw conflict(`Stock insuficiente para ${label}`);
    priced.push({ ...item, unitPrice: updated.price, label });
  }
  return priced;
}

async function checkPayments(
  tx: Transaction,
  payments: SalePaymentInput[],
  totalCents: number,
) {
  const methods = await tx
    .select()
    .from(schema.salesPaymentMethods)
    .where(
      inArray(
        schema.salesPaymentMethods.id,
        payments.map((p) => p.methodId),
      ),
    );
  const byId = new Map(methods.map((m) => [m.id, m]));
  let paidCents = 0;
  let cashCents = 0;
  for (const payment of payments) {
    const method = byId.get(payment.methodId);
    if (!method?.isActive) throw badRequest("Método de pago no válido");
    if (method.requiresReference && !payment.reference?.trim())
      throw badRequest(`${method.name} requiere número de operación`);
    paidCents += toCents(payment.amount);
    if (method.kind === "cash") cashCents += toCents(payment.amount);
  }
  if (paidCents !== totalCents)
    throw badRequest(
      `Los pagos suman S/ ${fromCents(paidCents).toFixed(2)} y el total es S/ ${fromCents(totalCents).toFixed(2)}`,
    );
  return cashCents;
}

async function saveOrder(
  tx: Transaction,
  data: SaleInput,
  cashSessionId: number,
  items: PricedItem[],
  totals: { subtotal: number; discount: number; total: number },
) {
  const [order] = await tx
    .insert(schema.salesOrders)
    .values({
      userId: data.userId,
      cashSessionId,
      ...totals,
      notes: data.notes ?? null,
      status: "COMPLETED",
    })
    .returning({ id: schema.salesOrders.id });
  await tx.insert(schema.salesOrderItems).values(
    items.map((item) => ({
      orderId: order.id,
      variantId: item.variantId,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      totalPrice: fromCents(toCents(item.unitPrice) * item.quantity),
    })),
  );
  await tx.insert(schema.inventoryStockMovements).values(
    items.map((item) => ({
      variantId: item.variantId,
      userId: data.userId,
      type: "SALE",
      quantity: -item.quantity,
      unitPrice: item.unitPrice,
      referenceId: order.id,
      notes: "Venta realizada",
    })),
  );
  await tx.insert(schema.salesPayments).values(
    data.payments.map((payment) => ({
      orderId: order.id,
      methodId: payment.methodId,
      amount: payment.amount,
      reference: payment.reference?.trim() || null,
    })),
  );
  return order.id;
}

export const salesService = {
  getPaymentMethods: async (db: DB) => {
    return db
      .select({
        id: schema.salesPaymentMethods.id,
        name: schema.salesPaymentMethods.name,
        kind: schema.salesPaymentMethods.kind,
        requiresReference: schema.salesPaymentMethods.requiresReference,
      })
      .from(schema.salesPaymentMethods)
      .where(eq(schema.salesPaymentMethods.isActive, true))
      .orderBy(schema.salesPaymentMethods.id);
  },

  // All or nothing: any failure rolls back stock, order, payments and cash.
  processSale: async (db: DB, data: SaleInput) => {
    if (!data.items.length) throw badRequest("La venta no tiene productos");
    if (!data.payments.length) throw badRequest("La venta no tiene pagos");
    if (data.items.some((i) => !Number.isInteger(i.quantity) || i.quantity < 1))
      throw badRequest("Cada cantidad debe ser un entero mayor a 0");
    if (data.payments.some((p) => !(p.amount > 0)))
      throw badRequest("Cada pago debe ser mayor a 0");
    return db.transaction(async (tx) => {
      const cashSessionId = await openCashSession(tx, data.userId);
      const items = await takeStock(tx, mergeItems(data.items));
      const subtotalCents = items.reduce(
        (sum, item) => sum + toCents(item.unitPrice) * item.quantity,
        0,
      );
      const discountCents = toCents(data.discount ?? 0);
      if (discountCents > subtotalCents)
        throw badRequest("El descuento no puede superar el subtotal");
      const totalCents = subtotalCents - discountCents;
      const cashCents = await checkPayments(tx, data.payments, totalCents);
      const orderId = await saveOrder(tx, data, cashSessionId, items, {
        subtotal: fromCents(subtotalCents),
        discount: fromCents(discountCents),
        total: fromCents(totalCents),
      });
      if (cashCents > 0)
        await tx
          .update(schema.financeCashSessions)
          .set({
            expectedBalance: sql`${schema.financeCashSessions.expectedBalance} + ${fromCents(cashCents)}`,
          })
          .where(eq(schema.financeCashSessions.id, cashSessionId));
      return {
        success: true as const,
        orderId,
        cashSessionId,
        subtotal: fromCents(subtotalCents),
        discount: fromCents(discountCents),
        total: fromCents(totalCents),
      };
    });
  },
};
