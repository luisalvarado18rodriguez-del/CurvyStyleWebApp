import { Elysia } from "elysia";
import { authGuard } from "../../core/auth.guard";
import { db, type DB } from "../../db/connection";
import { historyService } from "./history.service";

export function createHistoryRoutes(database: DB = db) {
  return new Elysia({ prefix: "/history" })
    .use(authGuard)
    .get("/movements", () => historyService.getMovements(database), {
      requireAuth: true,
    });
}
