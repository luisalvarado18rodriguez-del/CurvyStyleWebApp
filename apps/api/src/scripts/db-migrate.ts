import { join } from "node:path";
import { drizzle } from "drizzle-orm/bun-sql";
import { migrate } from "drizzle-orm/bun-sql/migrator";
import { readMigrationFiles } from "drizzle-orm/migrator";
import { createPool } from "../db/connection";

const migrationsFolder = join(import.meta.dir, "../../migrations");

async function main(): Promise<void> {
  const pool = createPool();
  try {
    const all = readMigrationFiles({ migrationsFolder });
    const [state] =
      await pool`SELECT to_regclass('drizzle.__drizzle_migrations') AS table_name`;
    let lastApplied = 0;
    if (state?.table_name) {
      const [row] =
        await pool`SELECT max(created_at) AS last_applied FROM drizzle.__drizzle_migrations`;
      lastApplied = Number(row?.last_applied ?? 0);
    }
    const pending = all.filter(
      (migration) => migration.folderMillis > lastApplied,
    );
    console.log(
      `${pending.length} migración(es) pendiente(s) de ${all.length}`,
    );
    await migrate(drizzle({ client: pool }), { migrationsFolder });
    console.log(`${pending.length} migración(es) aplicada(s)`);
  } finally {
    await pool.close();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
