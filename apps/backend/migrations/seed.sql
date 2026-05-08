-- Seed data for Curvystyle D1
-- Apply with: wrangler d1 execute curvystyle --file=./migrations/seed.sql [--local]

INSERT OR IGNORE INTO `sales_payment_methods` (`name`, `requires_reference`, `is_active`) VALUES
  ('Efectivo',    0, 1),
  ('Yape/Plin',   1, 1),
  ('POS Niubiz',  1, 1);
