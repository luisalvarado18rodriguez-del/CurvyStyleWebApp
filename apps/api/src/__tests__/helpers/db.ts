import { env } from 'cloudflare:test'
import coreSQL from '../../../migrations/0000_core.sql?raw'
import inventorySQL from '../../../migrations/0001_inventory.sql?raw'
import salesSQL from '../../../migrations/0002_sales.sql?raw'
import financeSQL from '../../../migrations/0003_finance.sql?raw'
import seedSQL from '../../../migrations/seed.sql?raw'
import { createDb } from '../../db/config'
import * as schema from '../../db/schema'

export const getDb = () => createDb(env.DB)

// D1 exec fails on SQL that starts with comments — strip them first
function stripComments(sql: string): string {
  return sql
    .replace(/--[^\r\n]*/g, '')
    .replace(/\/\*[\s\S]*?\*\//g, '')
}

async function execStatements(sql: string): Promise<void> {
  const statements = stripComments(sql)
    .split(';')
    .map((s) => s.trim())
    .filter((s) => s.length > 0)
  for (const stmt of statements) {
    await env.DB.prepare(stmt).run()
  }
}

export async function applySchema(): Promise<void> {
  for (const sql of [coreSQL, inventorySQL, salesSQL, financeSQL]) {
    await execStatements(sql)
  }
}

export async function applySeed(): Promise<void> {
  await execStatements(seedSQL)
}

export async function clearData(): Promise<void> {
  // Delete in reverse FK dependency order
  const tables = [
    'finance_reconciliations',
    'finance_cash_transactions',
    'finance_cash_sessions',
    'sales_payments',
    'sales_order_items',
    'sales_orders',
    'inventory_stock_movements',
    'inventory_adjustments',
    'inventory_product_variants',
    'inventory_products',
    'inventory_origins',
    'inventory_categories',
    'core_users',
    'sales_payment_methods',
  ]
  for (const table of tables) {
    await env.DB.prepare(`DELETE FROM "${table}"`).run()
  }
  // Reset autoincrement counters so IDs are predictable after re-seed
  try {
    await env.DB.prepare('DELETE FROM sqlite_sequence').run()
  } catch {
    // sqlite_sequence may not exist before first insert
  }
}

export async function insertTestUser(
  overrides: Partial<typeof schema.coreUsers.$inferInsert> = {}
): Promise<typeof schema.coreUsers.$inferSelect> {
  const [user] = await getDb()
    .insert(schema.coreUsers)
    .values({
      email: 'test@curvystyle.com',
      passwordHash: 'test:hash',
      fullName: 'Test User',
      role: 'admin',
      ...overrides,
    })
    .returning()
  return user
}

// Creates a user with a real PBKDF2 hash — use when testing login/password verification
export async function insertTestUserWithPassword(
  plainPassword: string,
  overrides: Partial<typeof schema.coreUsers.$inferInsert> = {}
): Promise<typeof schema.coreUsers.$inferSelect> {
  const { hashPassword } = await import('../../core/password')
  const passwordHash = await hashPassword(plainPassword)
  return insertTestUser({ passwordHash, ...overrides })
}

export async function insertTestVariant(stock = 10): Promise<{
  product: typeof schema.inventoryProducts.$inferSelect
  variant: typeof schema.inventoryProductVariants.$inferSelect
}> {
  const db = getDb()
  const [product] = await db
    .insert(schema.inventoryProducts)
    .values({ name: 'Test Product' })
    .returning()
  const [variant] = await db
    .insert(schema.inventoryProductVariants)
    .values({
      productId: product.id,
      barcode: 'TEST-001',
      size: 'M',
      price: 50.0,
      cost: 25.0,
      stock,
    })
    .returning()
  return { product, variant }
}

export async function insertTestSession(
  userId: number,
  openingBalance = 100
): Promise<typeof schema.financeCashSessions.$inferSelect> {
  const [session] = await getDb()
    .insert(schema.financeCashSessions)
    .values({
      userId,
      openingBalance,
      expectedBalance: openingBalance,
      status: 'open',
    })
    .returning()
  return session
}
