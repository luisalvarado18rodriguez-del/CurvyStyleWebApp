-- ─── CORE: Users & Authentication ───────────────────────────────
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

CREATE INDEX IF NOT EXISTS `idx_users_email` ON `core_users`(`email`);
