import { Elysia } from "elysia";
import type { AuthGuard } from "../../core/auth.guard";
import { db, type DB } from "../../db/connection";
import { historyService } from "./history.service";

export function createHistoryRoutes(guard: AuthGuard, database: DB = db) {
  return new Elysia({ prefix: "/history" })
    .use(guard)
    .get("/movements", () => historyService.getMovements(database), {
      requireAuth: true,
    });
}
