import { configServer } from "./config";
import { closeCache } from "./core/redis";
import { closeDb } from "./db/connection";
import { app } from "./index";

app.listen(configServer.server.port);
console.log(`Curvystyle API listening on port ${configServer.server.port}`);

async function shutdown(): Promise<void> {
  app.stop();
  await closeDb();
  closeCache();
  process.exit(0);
}

process.once("SIGINT", shutdown);
process.once("SIGTERM", shutdown);
