import { sqliteTable, text, integer, real } from 'drizzle-orm/sqlite-core'
import { sql } from 'drizzle-orm'

const now = sql`(datetime('now'))`

// ─── CORE ─────────────────────────────────────────────────────────────────────

export const coreUsers = sqliteTable('core_users', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  fullName: text('full_name').notNull(),
  role: text('role', { enum: ['admin', 'seller'] }).notNull().default('seller'),
  enable: integer('enable', { mode: 'boolean' }).notNull().default(true),
  createdAt: text('created_at').notNull().default(now),
  updatedAt: text('updated_at').notNull().default(now),
})

// ─── INVENTORY ────────────────────────────────────────────────────────────────

export const inventoryOrigins = sqliteTable('inventory_origins', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  createdAt: text('created_at').notNull().default(now),
})

export const inventoryCategories = sqliteTable('inventory_categories', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  description: text('description'),
  createdAt: text('created_at').notNull().default(now),
})

export const inventoryProducts = sqliteTable('inventory_products', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  description: text('description'),
  originId: integer('origin_id').references(() => inventoryOrigins.id),
  categoryId: integer('category_id').references(() => inventoryCategories.id),
  category: text('category'),
  imageUrl: text('image_url'),
  deletedAt: text('deleted_at'),
  createdAt: text('created_at').notNull().default(now),
  updatedAt: text('updated_at').notNull().default(now),
})

export const inventoryProductVariants = sqliteTable('inventory_product_variants', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  productId: integer('product_id').notNull().references(() => inventoryProducts.id, { onDelete: 'cascade' }),
  sku: text('sku'),
  barcode: text('barcode').notNull(),
  size: text('size').notNull(),
  color: text('color'),
  price: real('price').notNull().default(0),
  cost: real('cost').notNull().default(0),
  stock: integer('stock').notNull().default(0),
  createdAt: text('created_at').notNull().default(now),
  updatedAt: text('updated_at').notNull().default(now),
})

export const inventoryAdjustments = sqliteTable('inventory_adjustments', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  variantId: integer('variant_id').notNull().references(() => inventoryProductVariants.id, { onDelete: 'cascade' }),
  userId: integer('user_id').references(() => coreUsers.id),
  quantityChange: integer('quantity_change').notNull(),
  reason: text('reason'),
  createdAt: text('created_at').notNull().default(now),
})

export const inventoryStockMovements = sqliteTable('inventory_stock_movements', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  variantId: integer('variant_id').notNull().references(() => inventoryProductVariants.id),
  userId: integer('user_id').references(() => coreUsers.id),
  type: text('type').notNull(),
  quantity: integer('quantity').notNull(),
  unitPrice: real('unit_price'),
  referenceId: integer('reference_id'),
  notes: text('notes'),
  createdAt: text('created_at').notNull().default(now),
})

// ─── SALES ────────────────────────────────────────────────────────────────────

export const salesPaymentMethods = sqliteTable('sales_payment_methods', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  requiresReference: integer('requires_reference', { mode: 'boolean' }).notNull().default(false),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
})

export const salesOrders = sqliteTable('sales_orders', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  userId: integer('user_id').references(() => coreUsers.id),
  status: text('status').notNull().default('COMPLETED'),
  subtotal: real('subtotal').notNull().default(0),
  discount: real('discount').notNull().default(0),
  total: real('total').notNull().default(0),
  notes: text('notes'),
  createdAt: text('created_at').notNull().default(now),
})

export const salesOrderItems = sqliteTable('sales_order_items', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  orderId: integer('order_id').notNull().references(() => salesOrders.id, { onDelete: 'cascade' }),
  variantId: integer('variant_id').notNull().references(() => inventoryProductVariants.id),
  quantity: integer('quantity').notNull(),
  unitPrice: real('unit_price').notNull(),
  totalPrice: real('total_price').notNull(),
  createdAt: text('created_at').notNull().default(now),
})

export const salesPayments = sqliteTable('sales_payments', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  orderId: integer('order_id').notNull().references(() => salesOrders.id, { onDelete: 'cascade' }),
  methodId: integer('method_id').notNull().references(() => salesPaymentMethods.id),
  amount: real('amount').notNull(),
  reference: text('reference'),
  createdAt: text('created_at').notNull().default(now),
})

// ─── FINANCE ──────────────────────────────────────────────────────────────────

export const financeCashSessions = sqliteTable('finance_cash_sessions', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  userId: integer('user_id').references(() => coreUsers.id),
  openedAt: text('opened_at').notNull().default(now),
  closedAt: text('closed_at'),
  openingBalance: real('opening_balance').notNull().default(0),
  expectedBalance: real('expected_balance').notNull().default(0),
  actualBalance: real('actual_balance'),
  difference: real('difference'),
  status: text('status').notNull().default('open'),
  notes: text('notes'),
})

export const financeCashTransactions = sqliteTable('finance_cash_transactions', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  sessionId: integer('session_id').notNull().references(() => financeCashSessions.id, { onDelete: 'cascade' }),
  type: text('type').notNull(),
  amount: real('amount').notNull(),
  reason: text('reason').notNull(),
  createdAt: text('created_at').notNull().default(now),
})

export const financeReconciliations = sqliteTable('finance_reconciliations', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  sessionId: integer('session_id').notNull().references(() => financeCashSessions.id),
  countedCash: real('counted_cash').notNull(),
  countedYape: real('counted_yape').notNull(),
  countedCard: real('counted_card').notNull(),
  systemCash: real('system_cash').notNull(),
  systemYape: real('system_yape').notNull(),
  systemCard: real('system_card').notNull(),
  observation: text('observation'),
  createdAt: text('created_at').notNull().default(now),
})
