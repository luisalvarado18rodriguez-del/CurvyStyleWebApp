import { Elysia, t } from "elysia";
import type { AuthGuard } from "../../core/auth.guard";
import { db, type DB } from "../../db/connection";
import { dayRange, dayRangeQuery } from "../../core/day-range";
import { salesService } from "./sales.service";
import { financeService } from "../finance/finance.service";

// Only ids and quantities are accepted for items; the server prices them.
export const saleBody = t.Object({
  items: t.Array(
    t.Object({
      variantId: t.Integer({ minimum: 1 }),
      quantity: t.Integer({ minimum: 1, maximum: 1000 }),
    }),
    { minItems: 1, maxItems: 200 },
  ),
  payments: t.Array(
    t.Object({
      methodId: t.Integer({ minimum: 1 }),
      amount: t.Number({ exclusiveMinimum: 0, maximum: 1_000_000 }),
      reference: t.Optional(t.String({ maxLength: 64 })),
    }),
    { minItems: 1, maxItems: 10 },
  ),
  discount: t.Optional(t.Number({ minimum: 0, maximum: 1_000_000 })),
  notes: t.Optional(t.String({ maxLength: 500 })),
});

export function createSalesRoutes(guard: AuthGuard, database: DB = db) {
  return new Elysia({ prefix: "/sales" })
    .use(guard)
    .guard({ requireAuth: true }, (app) =>
      app
        .get("/payment-methods", () => salesService.getPaymentMethods(database))
        .get("/summary", async ({ authUser }) => {
          const summary = await salesService.getSummary(database, {
            viewerId: Number(authUser.id),
            userId: authUser.role === "admin" ? undefined : Number(authUser.id),
          });
          if (authUser.role === "admin") return summary;
          // Sellers get counts, not money: amounts would give away the blind count.
          return {
            today: { orders: summary.today.orders, units: summary.today.units },
            recent: summary.recent.map(({ total, ...sale }) => sale),
            lowStock: summary.lowStock,
            cashSession: summary.cashSession
              ? {
                  id: summary.cashSession.id,
                  openedAt: summary.cashSession.openedAt,
                }
              : null,
          };
        })
        .get(
          "/orders",
          async ({ query, authUser }) => {
            // A seller only sees the sales of her open cash session, just to
            // confirm they were registered; once she closes it the list is empty.
            if (authUser.role !== "admin") {
              const session = await financeService.getActiveSession(
                database,
                Number(authUser.id),
              );
              if (!session) return [];
              const orders = await salesService.listOrders(database, {
                cashSessionId: session.id,
                userId: Number(authUser.id),
              });
              // Proof that each sale was registered, without amounts.
              return orders.map(({ total, items, payments, ...order }) => ({
                ...order,
                items: items.map(({ unitPrice, ...item }) => item),
                payments: payments.map(({ amount, ...payment }) => payment),
              }));
            }
            const range = dayRange(query, true)!;
            return salesService.listOrders(database, {
              ...range,
              userId: query.userId,
            });
          },
          {
            query: t.Object({
              ...dayRangeQuery,
              userId: t.Optional(t.Numeric({ minimum: 1 })),
            }),
          },
        )
        // The author always comes from the token, never from the body.
        .post(
          "/",
          ({ body, authUser }) =>
            salesService.processSale(database, {
              ...body,
              userId: Number(authUser.id),
            }),
          { body: saleBody },
        ),
    );
}
