-- Curvystyle - Core Schema Setup
-- Run this before the individual functions

SET search_path TO core, public;

-- 1. Ensure columns exist in core.users
ALTER TABLE core.users ADD COLUMN IF NOT EXISTS status BOOLEAN DEFAULT true;
ALTER TABLE core.users ADD COLUMN IF NOT EXISTS enable BOOLEAN DEFAULT true;
ALTER TABLE core.users ADD COLUMN IF NOT EXISTS last_login BIGINT;

-- 2. Ensure initial admin exists if the table is empty
INSERT INTO core.users (email, password_hash, full_name, role)
SELECT 'admin@curvystyle.com', '$argon2id$v=19$m=65536,t=2,p=1$j6xofLBptoqMw4xMVEMBEtoGvj/0pFUkLvzFZJDMKsU$aM9ehPvZsEPlF5jEYGyk0YoQqtQCKZW+Ppr1injkv7s', 'Administrador Principal', 'admin'
WHERE NOT EXISTS (SELECT 1 FROM core.users WHERE role = 'admin');
