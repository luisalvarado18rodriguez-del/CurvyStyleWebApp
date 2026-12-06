import { cors } from "@elysiajs/cors";
import { Elysia, t } from "elysia";
import { configServer } from "./config";
import { listAudit, type IpResolver } from "./core/audit";
import { createAuthGuard } from "./core/auth.guard";
import { defaultClientIp } from "./core/client-ip";
import {
  AppError,
  internalError,
  pgErrorCode,
  validationMessage,
} from "./core/errors";
import { ALLOWED_IMAGE_TYPES } from "./core/image";
import { hitRateLimit, tooManyRequests } from "./core/rate-limit";
import { cache, type CacheClient } from "./core/redis";
import { createSessionService } from "./core/session";
import { storage, type Storage } from "./core/storage";
import { db, type DB } from "./db/connection";
import { createAuthRoutes, TRANSPORT_HEADER } from "./modules/core/auth.routes";
import { createUserRoutes } from "./modules/core/user.routes";
import { createFinanceRoutes } from "./modules/finance/finance.routes";
import { createHistoryRoutes } from "./modules/history/history.routes";
import { createInventoryRoutes } from "./modules/inventory/inventory.routes";
import { createSalesRoutes } from "./modules/sales/sales.routes";

const origins = [configServer.server.domainFrontend];
if (!configServer.server.isProduction) origins.push("http://localhost:5003");

export type AppOptions = { clientIp?: IpResolver };

export function createApp(
  database: DB = db,
  objectStorage: Storage = storage,
  cacheClient: CacheClient = cache,
  options: AppOptions = {},
) {
  const sessions = createSessionService(database, cacheClient);
  const guard = createAuthGuard(sessions);
  const clientIp = options.clientIp ?? defaultClientIp;
  const perMinute = {
    max: configServer.server.rateLimitPerMinute,
    windowSeconds: 60,
  };
  return (
    new Elysia()
      .use(
        cors({
          origin: [...new Set(origins)],
          methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
          allowedHeaders: ["Authorization", "Content-Type", TRANSPORT_HEADER],
          // The web sends its HttpOnly refresh cookie to /auth.
          credentials: true,
        }),
      )
      // Bun also enforces maxRequestBodySize in server.ts; this answers early
      // and keeps the limit testable without a real socket.
      .onRequest(async ({ request, server, status }) => {
        const length = Number(request.headers.get("content-length") ?? 0);
        if (length > configServer.server.maxBodyBytes)
          return status(413, { message: "La petición es demasiado grande" });
        // Global limit per real client IP, for every route (Traefik should
        // also limit in front of the API; see docs/operacion/despliegue.md).
        const ip = clientIp(request, server);
        if (!ip || request.method === "OPTIONS") return;
        const result = await hitRateLimit(cacheClient, "global", ip, perMinute);
        if (!result.allowed) return tooManyRequests(result.retryAfter);
      })
      .onError({ as: "global" }, ({ code, error, status }) => {
        if (error instanceof AppError)
          return status(error.status, { message: error.message });
        if (code === "VALIDATION")
          return status(400, { message: validationMessage(error) });
        if (code === "PARSE")
          return status(400, { message: "Cuerpo de la petición inválido" });
        if (code === "NOT_FOUND") return status(404, { message: "Not Found" });
        const pgCode = pgErrorCode(error);
        if (pgCode === "23505")
          return status(409, { message: "El registro ya existe" });
        if (pgCode === "23503")
          return status(409, {
            message: "El registro está relacionado con otros datos",
          });
        return status(500, internalError(error));
      })
      .get("/", () => "Curvystyle API - Online")
      .get("/files/*", async ({ params, redirect }) => {
        const key = params["*"];
        if (configServer.r2.publicUrl)
          return redirect(`${configServer.r2.publicUrl}/${key}`, 302);
        const object = await objectStorage.getObject(key);
        if (!object) return new Response("Not found", { status: 404 });
        const isImage = ALLOWED_IMAGE_TYPES.has(object.contentType ?? "");
        return new Response(object.body, {
          headers: {
            // Anything that is not a known image is downloaded, never rendered.
            "Content-Type": isImage
              ? object.contentType!
              : "application/octet-stream",
            ...(isImage ? {} : { "Content-Disposition": "attachment" }),
            "X-Content-Type-Options": "nosniff",
            "Content-Security-Policy": "default-src 'none'; sandbox",
            "Cache-Control": "public, max-age=31536000",
          },
        });
      })
      .use(
        createAuthRoutes({
          database,
          sessions,
          cache: cacheClient,
          guard,
          clientIp,
        }),
      )
      .use(createUserRoutes(guard, sessions, database))
      .use(createInventoryRoutes(guard, database, objectStorage))
      .use(createSalesRoutes(guard, database))
      .use(createFinanceRoutes(guard, database))
      .use(createHistoryRoutes(guard, database))
      .use(
        new Elysia().use(guard).get(
          "/audit",
          ({ query }) =>
            listAudit(database, {
              limit: query.limit ?? 50,
              offset: query.offset ?? 0,
              action: query.action,
              actorId: query.actorId,
            }),
          {
            requireAdmin: true,
            query: t.Object({
              limit: t.Optional(t.Integer({ minimum: 1, maximum: 200 })),
              offset: t.Optional(t.Integer({ minimum: 0 })),
              action: t.Optional(t.String({ maxLength: 60 })),
              actorId: t.Optional(t.Integer({ minimum: 1 })),
            }),
          },
        ),
      )
  );
}

export const app = createApp();
