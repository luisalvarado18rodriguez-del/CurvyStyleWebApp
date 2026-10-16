import { cors } from "@elysiajs/cors";
import { Elysia } from "elysia";
import { configServer } from "./config";
import { createAuthGuard } from "./core/auth.guard";
import { cache, type CacheClient } from "./core/redis";
import { createSessionService } from "./core/session";
import { storage, type Storage } from "./core/storage";
import { db, type DB } from "./db/connection";
import { createAuthRoutes } from "./modules/core/auth.routes";
import { createUserRoutes } from "./modules/core/user.routes";
import { createFinanceRoutes } from "./modules/finance/finance.routes";
import { createHistoryRoutes } from "./modules/history/history.routes";
import { createInventoryRoutes } from "./modules/inventory/inventory.routes";
import { createSalesRoutes } from "./modules/sales/sales.routes";

const origins = [configServer.server.domainFrontend];
if (!configServer.server.isProduction) origins.push("http://localhost:5003");

export function createApp(
  database: DB = db,
  objectStorage: Storage = storage,
  cacheClient: CacheClient = cache,
) {
  const sessions = createSessionService(database, cacheClient);
  const guard = createAuthGuard(sessions);
  return new Elysia()
    .use(
      cors({
        origin: [...new Set(origins)],
        methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allowedHeaders: ["Authorization", "Content-Type"],
      }),
    )
    .onError({ as: "global" }, ({ code, error, status }) => {
      const message = error instanceof Error ? error.message : String(error);
      if (code === "VALIDATION" || code === "PARSE")
        return status(400, { message });
      if (code === "NOT_FOUND") return status(404, { message: "Not Found" });
      console.error("[API Error]", message);
      return status(500, { error: message });
    })
    .get("/", () => "Curvystyle API - Online")
    .get("/files/*", async ({ params }) => {
      const object = await objectStorage.getObject(params["*"]);
      if (!object) return new Response("Not found", { status: 404 });
      return new Response(object.body, {
        headers: {
          "Content-Type": object.contentType ?? "application/octet-stream",
          "Cache-Control": "public, max-age=31536000",
        },
      });
    })
    .use(createAuthRoutes({ database, sessions, cache: cacheClient, guard }))
    .use(createUserRoutes(guard, sessions, database))
    .use(createInventoryRoutes(guard, database, objectStorage))
    .use(createSalesRoutes(guard, database))
    .use(createFinanceRoutes(guard, database))
    .use(createHistoryRoutes(guard, database));
}

export const app = createApp();
