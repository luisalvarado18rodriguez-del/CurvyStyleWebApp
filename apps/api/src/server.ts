import { configServer } from "./config";
import { closeCache } from "./core/redis";
import { purgeExpiredSessions } from "./core/session";
import { closeDb, db } from "./db/connection";
import { app } from "./index";

app.listen({
  port: configServer.server.port,
  maxRequestBodySize: configServer.server.maxBodyBytes,
});
console.log(`Curvystyle API listening on port ${configServer.server.port}`);

const PURGE_INTERVAL_MS = 24 * 60 * 60 * 1000;

function purgeSessions(): void {
  purgeExpiredSessions(db).catch((error: unknown) => {
    console.error("[Sessions] No se pudo depurar sesiones", error);
  });
}

purgeSessions();
setInterval(purgeSessions, PURGE_INTERVAL_MS).unref();

async function shutdown(): Promise<void> {
  app.stop();
  await closeDb();
  closeCache();
  process.exit(0);
}

process.once("SIGINT", shutdown);
process.once("SIGTERM", shutdown);
