import { Elysia } from "elysia";
import { authGuard } from "../../core/auth.guard";
import { db, type DB } from "../../db/connection";
import { salesService } from "./sales.service";

type SaleInput = Parameters<typeof salesService.processSale>[1];

export function createSalesRoutes(database: DB = db) {
  return new Elysia({ prefix: "/sales" })
    .use(authGuard)
    .guard({ requireAuth: true }, (app) =>
      app
        .get("/payment-methods", () => salesService.getPaymentMethods(database))
        .post("/", async ({ body, status }) => {
          const result = await salesService.processSale(
            database,
            body as SaleInput,
          );
          return result.success ? result : status(500, result);
        }),
    );
}
