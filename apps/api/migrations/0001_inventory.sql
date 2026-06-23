-- ─── INVENTORY: Products, Variants, Stock ───────────────────────
-- Depends on: 0000_core (core_users)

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

CREATE INDEX IF NOT EXISTS `idx_variants_product` ON `inventory_product_variants`(`product_id`);
CREATE INDEX IF NOT EXISTS `idx_movements_variant` ON `inventory_stock_movements`(`variant_id`);
