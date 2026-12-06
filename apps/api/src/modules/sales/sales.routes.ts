import { Elysia, t } from "elysia";
import type { AuthGuard } from "../../core/auth.guard";
import { db, type DB } from "../../db/connection";
import { salesService } from "./sales.service";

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
        .get("/summary", ({ authUser }) =>
          salesService.getSummary(database, {
            viewerId: Number(authUser.id),
            userId: authUser.role === "admin" ? undefined : Number(authUser.id),
          }),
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
