-- ─── SALES: Orders, Items, Payments ─────────────────────────────
-- Depends on: 0000_core (core_users), 0001_inventory (inventory_product_variants)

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

CREATE INDEX IF NOT EXISTS `idx_orders_user` ON `sales_orders`(`user_id`);
CREATE INDEX IF NOT EXISTS `idx_payments_order` ON `sales_payments`(`order_id`);
