import { Elysia, t } from "elysia";
import { dayRange, dayRangeQuery } from "../../core/day-range";
import type { AuthGuard } from "../../core/auth.guard";
import { db, type DB } from "../../db/connection";
import { historyService } from "./history.service";

export function createHistoryRoutes(guard: AuthGuard, database: DB = db) {
  return (
    new Elysia({ prefix: "/history" })
      .use(guard)
      // Every movement of every user: admins only. Sellers have /sales/orders
      // for their own sales.
      .get(
        "/movements",
        ({ query }) =>
          historyService.getMovements(database, dayRange(query, false)),
        { requireAdmin: true, query: t.Object(dayRangeQuery) },
      )
  );
}
