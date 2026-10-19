import { Elysia } from "elysia";
import type { AuthGuard } from "../../core/auth.guard";
import { db, type DB } from "../../db/connection";
import { salesService } from "./sales.service";

type SaleInput = Parameters<typeof salesService.processSale>[1];

export function createSalesRoutes(guard: AuthGuard, database: DB = db) {
  return new Elysia({ prefix: "/sales" })
    .use(guard)
    .guard({ requireAuth: true }, (app) =>
      app
        .get("/payment-methods", () => salesService.getPaymentMethods(database))
        // The author always comes from the token, never from the body.
        .post("/", async ({ body, status, authUser }) => {
          const result = await salesService.processSale(database, {
            ...(body as SaleInput),
            userId: Number(authUser.id),
          });
          return result.success ? result : status(500, result);
        }),
    );
}
