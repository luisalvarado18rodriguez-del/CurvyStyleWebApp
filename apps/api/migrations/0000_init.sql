-- Curvystyle D1 Schema — SQLite compatible
-- Apply with: wrangler d1 migrations apply curvystyle [--local]

CREATE TABLE IF NOT EXISTS `core_users` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `email` text NOT NULL UNIQUE,
  `password_hash` text NOT NULL,
  `full_name` text NOT NULL,
  `role` text NOT NULL DEFAULT 'seller',
  `enable` integer NOT NULL DEFAULT 1,
  `created_at` text NOT NULL DEFAULT (datetime('now')),
  `updated_at` text NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS `inventory_origins` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `name` text NOT NULL,
  `created_at` text NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS `inventory_categories` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `name` text NOT NULL,
  `description` text,
  `created_at` text NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS `inventory_products` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `name` text NOT NULL,
  `description` text,
  `origin_id` integer REFERENCES `inventory_origins`(`id`),
  `category_id` integer REFERENCES `inventory_categories`(`id`),
  `category` text,
  `image_url` text,
  `deleted_at` text,
  `created_at` text NOT NULL DEFAULT (datetime('now')),
  `updated_at` text NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS `inventory_product_variants` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `product_id` integer NOT NULL REFERENCES `inventory_products`(`id`) ON DELETE CASCADE,
  `sku` text,
  `barcode` text NOT NULL,
  `size` text NOT NULL,
  `color` text,
  `price` real NOT NULL DEFAULT 0,
  `cost` real NOT NULL DEFAULT 0,
  `stock` integer NOT NULL DEFAULT 0,
  `created_at` text NOT NULL DEFAULT (datetime('now')),
  `updated_at` text NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS `inventory_adjustments` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `variant_id` integer NOT NULL REFERENCES `inventory_product_variants`(`id`) ON DELETE CASCADE,
  `user_id` integer REFERENCES `core_users`(`id`),
  `quantity_change` integer NOT NULL,
  `reason` text,
  `created_at` text NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS `inventory_stock_movements` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `variant_id` integer NOT NULL REFERENCES `inventory_product_variants`(`id`),
  `user_id` integer REFERENCES `core_users`(`id`),
  `type` text NOT NULL,
  `quantity` integer NOT NULL,
  `unit_price` real,
  `reference_id` integer,
  `notes` text,
  `created_at` text NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS `sales_payment_methods` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `name` text NOT NULL,
  `requires_reference` integer NOT NULL DEFAULT 0,
  `is_active` integer NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS `sales_orders` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `user_id` integer REFERENCES `core_users`(`id`),
  `status` text NOT NULL DEFAULT 'COMPLETED',
  `subtotal` real NOT NULL DEFAULT 0,
  `discount` real NOT NULL DEFAULT 0,
  `total` real NOT NULL DEFAULT 0,
  `notes` text,
  `created_at` text NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS `sales_order_items` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `order_id` integer NOT NULL REFERENCES `sales_orders`(`id`) ON DELETE CASCADE,
  `variant_id` integer NOT NULL REFERENCES `inventory_product_variants`(`id`),
  `quantity` integer NOT NULL,
  `unit_price` real NOT NULL,
  `total_price` real NOT NULL,
  `created_at` text NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS `sales_payments` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `order_id` integer NOT NULL REFERENCES `sales_orders`(`id`) ON DELETE CASCADE,
  `method_id` integer NOT NULL REFERENCES `sales_payment_methods`(`id`),
  `amount` real NOT NULL,
  `reference` text,
  `created_at` text NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS `finance_cash_sessions` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `user_id` integer REFERENCES `core_users`(`id`),
  `opened_at` text NOT NULL DEFAULT (datetime('now')),
  `closed_at` text,
  `opening_balance` real NOT NULL DEFAULT 0,
  `expected_balance` real NOT NULL DEFAULT 0,
  `actual_balance` real,
  `difference` real,
  `status` text NOT NULL DEFAULT 'open',
  `notes` text
);

CREATE TABLE IF NOT EXISTS `finance_cash_transactions` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `session_id` integer NOT NULL REFERENCES `finance_cash_sessions`(`id`) ON DELETE CASCADE,
  `type` text NOT NULL,
  `amount` real NOT NULL,
  `reason` text NOT NULL,
  `created_at` text NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS `finance_reconciliations` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `session_id` integer NOT NULL REFERENCES `finance_cash_sessions`(`id`),
  `counted_cash` real NOT NULL,
  `counted_yape` real NOT NULL,
  `counted_card` real NOT NULL,
  `system_cash` real NOT NULL,
  `system_yape` real NOT NULL,
  `system_card` real NOT NULL,
  `observation` text,
  `created_at` text NOT NULL DEFAULT (datetime('now'))
);

-- Indexes
CREATE INDEX IF NOT EXISTS `idx_users_email` ON `core_users`(`email`);
CREATE INDEX IF NOT EXISTS `idx_variants_product` ON `inventory_product_variants`(`product_id`);
CREATE INDEX IF NOT EXISTS `idx_movements_variant` ON `inventory_stock_movements`(`variant_id`);
CREATE INDEX IF NOT EXISTS `idx_orders_user` ON `sales_orders`(`user_id`);
CREATE INDEX IF NOT EXISTS `idx_payments_order` ON `sales_payments`(`order_id`);
CREATE INDEX IF NOT EXISTS `idx_sessions_user` ON `finance_cash_sessions`(`user_id`);
