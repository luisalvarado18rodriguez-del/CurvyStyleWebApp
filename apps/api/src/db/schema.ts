import {
  pgTable,
  text,
  integer,
  serial,
  boolean,
  numeric,
  timestamp,
  index,
  uniqueIndex,
  check,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

// CHECK keeps the role constraint inside each test schema.
const money = (name: string) =>
  numeric(name, { precision: 12, scale: 2, mode: "number" });
const dateTime = (name: string) => timestamp(name, { withTimezone: true });

// ─── CORE ─────────────────────────────────────────────────────────────────────

export const coreUsers = pgTable(
  "core_users",
  {
    id: serial("id").primaryKey(),
    email: text("email").notNull().unique(),
    passwordHash: text("password_hash").notNull(),
    fullName: text("full_name").notNull(),
    role: text("role", { enum: ["admin", "seller"] })
      .notNull()
      .default("seller"),
    enable: boolean("enable").notNull().default(true),
    createdAt: dateTime("created_at").notNull().defaultNow(),
    updatedAt: dateTime("updated_at").notNull().defaultNow(),
  },
  (table) => [
    index("idx_users_email").on(table.email),
    check("core_users_role_check", sql`${table.role} IN ('admin', 'seller')`),
  ],
);

export const coreSessions = pgTable(
  "core_sessions",
  {
    id: text("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => coreUsers.id, { onDelete: "cascade" }),
    refreshTokenHash: text("refresh_token_hash").notNull(),
    device: text("device"),
    ipAddress: text("ip_address"),
    createdAt: dateTime("created_at").notNull().defaultNow(),
    lastUsedAt: dateTime("last_used_at").notNull().defaultNow(),
    expiresAt: dateTime("expires_at").notNull(),
    revokedAt: dateTime("revoked_at"),
  },
  (table) => [
    index("idx_sessions_user_id").on(table.userId),
    index("idx_sessions_expires_at").on(table.expiresAt),
  ],
);

// ─── INVENTORY ────────────────────────────────────────────────────────────────

export const inventoryOrigins = pgTable("inventory_origins", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  createdAt: dateTime("created_at").notNull().defaultNow(),
});

export const inventoryCategories = pgTable("inventory_categories", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description"),
  createdAt: dateTime("created_at").notNull().defaultNow(),
});

export const inventoryProducts = pgTable("inventory_products", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description"),
  originId: integer("origin_id").references(() => inventoryOrigins.id),
  categoryId: integer("category_id").references(() => inventoryCategories.id),
  category: text("category"),
  imageUrl: text("image_url"),
  deletedAt: dateTime("deleted_at"),
  createdAt: dateTime("created_at").notNull().defaultNow(),
  updatedAt: dateTime("updated_at").notNull().defaultNow(),
});

export const inventoryProductVariants = pgTable(
  "inventory_product_variants",
  {
    id: serial("id").primaryKey(),
    productId: integer("product_id")
      .notNull()
      .references(() => inventoryProducts.id, { onDelete: "cascade" }),
    sku: text("sku"),
    barcode: text("barcode").notNull(),
    size: text("size").notNull(),
    color: text("color"),
    price: money("price").notNull().default(0),
    cost: money("cost").notNull().default(0),
    stock: integer("stock").notNull().default(0),
    createdAt: dateTime("created_at").notNull().defaultNow(),
    updatedAt: dateTime("updated_at").notNull().defaultNow(),
  },
  (table) => [index("idx_variants_product").on(table.productId)],
);

export const inventoryAdjustments = pgTable("inventory_adjustments", {
  id: serial("id").primaryKey(),
  variantId: integer("variant_id")
    .notNull()
    .references(() => inventoryProductVariants.id, { onDelete: "cascade" }),
  userId: integer("user_id").references(() => coreUsers.id),
  quantityChange: integer("quantity_change").notNull(),
  reason: text("reason"),
  createdAt: dateTime("created_at").notNull().defaultNow(),
});

export const inventoryStockMovements = pgTable(
  "inventory_stock_movements",
  {
    id: serial("id").primaryKey(),
    variantId: integer("variant_id")
      .notNull()
      .references(() => inventoryProductVariants.id),
    userId: integer("user_id").references(() => coreUsers.id),
    type: text("type").notNull(),
    quantity: integer("quantity").notNull(),
    unitPrice: money("unit_price"),
    referenceId: integer("reference_id"),
    notes: text("notes"),
    createdAt: dateTime("created_at").notNull().defaultNow(),
  },
  (table) => [index("idx_movements_variant").on(table.variantId)],
);

// ─── SALES ────────────────────────────────────────────────────────────────────

export const salesPaymentMethods = pgTable(
  "sales_payment_methods",
  {
    id: serial("id").primaryKey(),
    name: text("name").notNull(),
    requiresReference: boolean("requires_reference").notNull().default(false),
    isActive: boolean("is_active").notNull().default(true),
  },
  (table) => [uniqueIndex("sales_payment_methods_name_unique").on(table.name)],
);

export const salesOrders = pgTable(
  "sales_orders",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").references(() => coreUsers.id),
    status: text("status").notNull().default("COMPLETED"),
    subtotal: money("subtotal").notNull().default(0),
    discount: money("discount").notNull().default(0),
    total: money("total").notNull().default(0),
    notes: text("notes"),
    createdAt: dateTime("created_at").notNull().defaultNow(),
  },
  (table) => [index("idx_orders_user").on(table.userId)],
);

export const salesOrderItems = pgTable("sales_order_items", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id")
    .notNull()
    .references(() => salesOrders.id, { onDelete: "cascade" }),
  variantId: integer("variant_id")
    .notNull()
    .references(() => inventoryProductVariants.id),
  quantity: integer("quantity").notNull(),
  unitPrice: money("unit_price").notNull(),
  totalPrice: money("total_price").notNull(),
  createdAt: dateTime("created_at").notNull().defaultNow(),
});

export const salesPayments = pgTable(
  "sales_payments",
  {
    id: serial("id").primaryKey(),
    orderId: integer("order_id")
      .notNull()
      .references(() => salesOrders.id, { onDelete: "cascade" }),
    methodId: integer("method_id")
      .notNull()
      .references(() => salesPaymentMethods.id),
    amount: money("amount").notNull(),
    reference: text("reference"),
    createdAt: dateTime("created_at").notNull().defaultNow(),
  },
  (table) => [index("idx_payments_order").on(table.orderId)],
);

// ─── FINANCE ──────────────────────────────────────────────────────────────────

export const financeCashSessions = pgTable(
  "finance_cash_sessions",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").references(() => coreUsers.id),
    openedAt: dateTime("opened_at").notNull().defaultNow(),
    closedAt: dateTime("closed_at"),
    openingBalance: money("opening_balance").notNull().default(0),
    expectedBalance: money("expected_balance").notNull().default(0),
    actualBalance: money("actual_balance"),
    difference: money("difference"),
    status: text("status").notNull().default("open"),
    notes: text("notes"),
  },
  (table) => [index("idx_sessions_user").on(table.userId)],
);

export const financeCashTransactions = pgTable("finance_cash_transactions", {
  id: serial("id").primaryKey(),
  sessionId: integer("session_id")
    .notNull()
    .references(() => financeCashSessions.id, { onDelete: "cascade" }),
  type: text("type").notNull(),
  amount: money("amount").notNull(),
  reason: text("reason").notNull(),
  createdAt: dateTime("created_at").notNull().defaultNow(),
});

export const financeReconciliations = pgTable("finance_reconciliations", {
  id: serial("id").primaryKey(),
  sessionId: integer("session_id")
    .notNull()
    .references(() => financeCashSessions.id),
  countedCash: money("counted_cash").notNull(),
  countedYape: money("counted_yape").notNull(),
  countedCard: money("counted_card").notNull(),
  systemCash: money("system_cash").notNull(),
  systemYape: money("system_yape").notNull(),
  systemCard: money("system_card").notNull(),
  observation: text("observation"),
  createdAt: dateTime("created_at").notNull().defaultNow(),
});
