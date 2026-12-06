import { SQL } from "bun";
import { drizzle } from "drizzle-orm/bun-sql";
import { configServer } from "../config";
import * as schema from "./schema";

let pool: SQL | undefined;
let database: ReturnType<typeof drizzle<typeof schema>> | undefined;

export function createPool(
  max = configServer.db.maxPoolSize,
  searchPath?: string,
): SQL {
  const { host, port, name, user, password, ssl } = configServer.db;
  return new SQL({
    hostname: host,
    port,
    database: name,
    username: user,
    password,
    max,
    idleTimeout: 20,
    connectionTimeout: 10,
    ssl: ssl ? "require" : false,
    connection: searchPath ? { search_path: searchPath } : undefined,
  });
}

export function getDb() {
  pool ??= createPool();
  database ??= drizzle({ client: pool, schema });
  return database;
}

export const db = new Proxy({} as ReturnType<typeof getDb>, {
  get(_target, key) {
    return Reflect.get(getDb(), key);
  },
});

export type DB = ReturnType<typeof getDb>;

export async function closeDb(): Promise<void> {
  if (pool) await pool.close();
  pool = undefined;
  database = undefined;
}
