-- Curvystyle POS - Unified Database Schema
-- Last Updated: 2026-04-20
-- This file consolidates core, inventory, sales, and finance schemas into a single deployment script.

-- 1. SCHEMAS & GLOBAL ENUMS
-- ==========================================

-- Ensure we have a default schema for global types
SET search_path TO public, core, inventory, sales, finance;

CREATE SCHEMA IF NOT EXISTS core;
CREATE SCHEMA IF NOT EXISTS inventory;
CREATE SCHEMA IF NOT EXISTS sales;
CREATE SCHEMA IF NOT EXISTS finance;

DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'user_role') THEN
        CREATE TYPE user_role AS ENUM ('admin', 'seller');
    END IF;
END $$;

-- ==========================================
-- 2. CORE SCHEMA (Identity & Brand)
-- ==========================================

-- Users
CREATE TABLE IF NOT EXISTS core.users (
    id SERIAL PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    full_name VARCHAR(255),
    role user_role DEFAULT 'seller', 
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- ==========================================
-- 3. INVENTORY SCHEMA (Products & Matrix)
-- ==========================================

-- Origins (Procedencia: Temu, AliExpress, etc.)
CREATE TABLE IF NOT EXISTS inventory.origins (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Categories
CREATE TABLE IF NOT EXISTS inventory.categories (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Products Base
CREATE TABLE IF NOT EXISTS inventory.products (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    origin_id INTEGER REFERENCES inventory.origins(id),
    category_id INTEGER REFERENCES inventory.categories(id),
    category VARCHAR(100),
    image_url TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);


-- Product Variants (The Matrix: Sizes/Colors)
CREATE TABLE IF NOT EXISTS inventory.product_variants (
    id SERIAL PRIMARY KEY,
    product_id INTEGER REFERENCES inventory.products(id) ON DELETE CASCADE,
    sku VARCHAR(100),
    barcode VARCHAR(100) NOT NULL,
    size VARCHAR(50) NOT NULL,
    color VARCHAR(50),
    price DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    cost DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    stock INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Stock History
CREATE TABLE IF NOT EXISTS inventory.inventory_adjustments (
    id SERIAL PRIMARY KEY,
    variant_id INTEGER REFERENCES inventory.product_variants(id) ON DELETE CASCADE,
    user_id INTEGER REFERENCES core.users(id),
    quantity_change INTEGER NOT NULL,
    reason VARCHAR(255),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- ==========================================
-- 4. SALES SCHEMA (POS & Transactions)
-- ==========================================

-- Payment Methods
CREATE TABLE IF NOT EXISTS sales.payment_methods (
    id SERIAL PRIMARY KEY,
    name VARCHAR(50) NOT NULL,
    requires_reference BOOLEAN DEFAULT FALSE,
    is_active BOOLEAN DEFAULT TRUE
);

INSERT INTO sales.payment_methods (name, requires_reference) VALUES
('Efectivo', FALSE),
('Yape/Plin', TRUE),
('POS Niubiz', TRUE)
ON CONFLICT DO NOTHING;

-- Orders
CREATE TABLE IF NOT EXISTS sales.orders (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES core.users(id),
    status VARCHAR(20) DEFAULT 'completed',
    subtotal DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    discount DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    total DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Order Detail
CREATE TABLE IF NOT EXISTS sales.order_items (
    id SERIAL PRIMARY KEY,
    order_id INTEGER REFERENCES sales.orders(id) ON DELETE CASCADE,
    variant_id INTEGER REFERENCES inventory.product_variants(id),
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    unit_price DECIMAL(10, 2) NOT NULL,
    total_price DECIMAL(10, 2) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Transactions
CREATE TABLE IF NOT EXISTS sales.payments (
    id SERIAL PRIMARY KEY,
    order_id INTEGER REFERENCES sales.orders(id) ON DELETE CASCADE,
    method_id INTEGER REFERENCES sales.payment_methods(id),
    amount DECIMAL(10, 2) NOT NULL,
    reference VARCHAR(100),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- ==========================================
-- 5. FINANCE SCHEMA (Cash & Reconciliation)
-- ==========================================

-- Shift Management
CREATE TABLE IF NOT EXISTS finance.cash_sessions (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES core.users(id),
    opened_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    closed_at TIMESTAMP WITH TIME ZONE,
    opening_balance DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    expected_balance DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    actual_balance DECIMAL(10, 2),
    difference DECIMAL(10, 2),
    status VARCHAR(20) DEFAULT 'open',
    notes TEXT
);

-- Petty Cash / Extra Movements
CREATE TABLE IF NOT EXISTS finance.cash_transactions (
    id SERIAL PRIMARY KEY,
    session_id INTEGER REFERENCES finance.cash_sessions(id) ON DELETE CASCADE,
    type VARCHAR(20) NOT NULL,
    amount DECIMAL(10, 2) NOT NULL,
    reason VARCHAR(255) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Arqueo (Daily Reconciliation)
CREATE TABLE IF NOT EXISTS finance.reconciliations (
    id SERIAL PRIMARY KEY,
    session_id INTEGER REFERENCES finance.cash_sessions(id),
    counted_cash DECIMAL(10, 2) NOT NULL,
    counted_yape DECIMAL(10, 2) NOT NULL,
    counted_card DECIMAL(10, 2) NOT NULL,
    system_cash DECIMAL(10, 2) NOT NULL,
    system_yape DECIMAL(10, 2) NOT NULL,
    system_card DECIMAL(10, 2) NOT NULL,
    observation TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- ==========================================
-- 6. INDEXES
-- ==========================================

CREATE INDEX IF NOT EXISTS idx_users_email ON core.users(email);
CREATE INDEX IF NOT EXISTS idx_inventory_products_category ON inventory.products(category_id);
CREATE INDEX IF NOT EXISTS idx_inventory_variants_barcode ON inventory.product_variants(barcode);
CREATE INDEX IF NOT EXISTS idx_orders_user ON sales.orders(user_id);
CREATE INDEX IF NOT EXISTS idx_payments_order ON sales.payments(order_id);
CREATE INDEX IF NOT EXISTS idx_cash_sessions_user ON finance.cash_sessions(user_id);
