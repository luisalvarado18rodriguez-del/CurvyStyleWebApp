-- ─── FINANCE: Cash Sessions, Transactions, Reconciliation ──────
-- Depends on: 0000_core (core_users)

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

CREATE INDEX IF NOT EXISTS `idx_sessions_user` ON `finance_cash_sessions`(`user_id`);
