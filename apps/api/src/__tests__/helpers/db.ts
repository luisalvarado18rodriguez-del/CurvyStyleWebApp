import { randomUUID } from "node:crypto";
import { join } from "node:path";
import { SQL } from "bun";
import { drizzle } from "drizzle-orm/bun-sql";
import { readMigrationFiles } from "drizzle-orm/migrator";
import type { PgDialect } from "drizzle-orm/pg-core";
import { configServer } from "../../config";
import { createPool, type DB } from "../../db/connection";
import * as schema from "../../db/schema";

const testSchema = `test_${randomUUID().replaceAll("-", "")}`;
const tableNames = [
  "audit_log",
  "inventory_stock_reports",
  "finance_reconciliations",
  "finance_cash_transactions",
  "finance_cash_sessions",
  "sales_payments",
  "sales_order_items",
  "sales_orders",
  "inventory_stock_movements",
  "inventory_adjustments",
  "inventory_product_variants",
  "inventory_products",
  "inventory_origins",
  "inventory_categories",
  "core_sessions",
  "core_users",
  "sales_payment_methods",
] as const;

let pool: SQL;
let database: DB;

export function getDb(): DB {
  return database;
}

export async function applySchema(): Promise<void> {
  if (["localhost", "127.0.0.1", "::1"].includes(configServer.db.host)) {
    throw new Error("Las pruebas no pueden usar PostgreSQL local");
  }
  pool = createPool(1, testSchema);
  await pool.unsafe(`CREATE SCHEMA "${testSchema}"`);
  database = drizzle({ client: pool, schema });
  const migrations = readMigrationFiles({
    migrationsFolder: join(import.meta.dir, "../../../migrations"),
  });
  const isolated = migrations.map((migration) => ({
    ...migration,
    sql: migration.sql.map((statement) =>
      statement.replaceAll('"public".', `"${testSchema}".`),
    ),
  }));
  const migrationDb = database as unknown as {
    dialect: PgDialect;
    session: Parameters<PgDialect["migrate"]>[1];
  };
  await migrationDb.dialect.migrate(isolated, migrationDb.session, {
    migrationsFolder: join(import.meta.dir, "../../../migrations"),
    migrationsSchema: testSchema,
  });
}

export async function disposeTestDb(): Promise<void> {
  await pool.unsafe(`DROP SCHEMA "${testSchema}" CASCADE`);
  await pool.close();
}

export async function applySeed(): Promise<void> {
  await database
    .insert(schema.salesPaymentMethods)
    .values([
      { name: "Efectivo", requiresReference: false, kind: "cash" },
      { name: "Yape/Plin", requiresReference: true, kind: "yape" },
      { name: "POS Niubiz", requiresReference: true, kind: "card" },
    ])
    .onConflictDoNothing({ target: schema.salesPaymentMethods.name });
}

export async function clearData(): Promise<void> {
  await pool.unsafe(
    `TRUNCATE ${tableNames.map((name) => `"${name}"`).join(", ")} RESTART IDENTITY`,
  );
}

export async function insertTestUser(
  overrides: Partial<typeof schema.coreUsers.$inferInsert> = {},
): Promise<typeof schema.coreUsers.$inferSelect> {
  const [user] = await database
    .insert(schema.coreUsers)
    .values({
      email: "test@curvystyle.com",
      passwordHash: "test:hash",
      fullName: "Test User",
      role: "admin",
      ...overrides,
    })
    .returning();
  return user;
}

export async function insertTestUserWithPassword(
  plainPassword: string,
  overrides: Partial<typeof schema.coreUsers.$inferInsert> = {},
): Promise<typeof schema.coreUsers.$inferSelect> {
  const { hashPassword } = await import("../../core/password");
  return insertTestUser({
    passwordHash: await hashPassword(plainPassword),
    ...overrides,
  });
}

export async function insertTestVariant(stock = 10): Promise<{
  product: typeof schema.inventoryProducts.$inferSelect;
  variant: typeof schema.inventoryProductVariants.$inferSelect;
}> {
  const [product] = await database
    .insert(schema.inventoryProducts)
    .values({ name: "Test Product" })
    .returning();
  const [variant] = await database
    .insert(schema.inventoryProductVariants)
    .values({
      productId: product.id,
      barcode: "TEST-001",
      size: "M",
      price: 50,
      cost: 25,
      stock,
    })
    .returning();
  return { product, variant };
}

export async function insertTestSession(
  userId: number,
  openingBalance = 100,
): Promise<typeof schema.financeCashSessions.$inferSelect> {
  const [session] = await database
    .insert(schema.financeCashSessions)
    .values({
      userId,
      openingBalance,
      expectedBalance: openingBalance,
      status: "open",
    })
    .returning();
  return session;
}
