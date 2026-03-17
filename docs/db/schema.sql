-- Database Schema for Curvystyle
-- Created: 2026-03-16
-- Description: POS System for fashion retail with matrix inventory (sizes) and cash reconciliation.

-- Database & Schema Setup
DO $$ 
BEGIN
    IF current_database() != 'curvystyle' THEN
        RAISE EXCEPTION 'Este script debe ejecutarse solo en la base de datos "curvystyle". Actualmente estás en "%"', current_database();
    END IF;
END $$;

CREATE SCHEMA IF NOT EXISTS core;
SET search_path TO core, public;

-- 1. Users & Roles
CREATE TABLE IF NOT EXISTS core.users (
    id SERIAL PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    full_name VARCHAR(255),
    role VARCHAR(50) DEFAULT 'seller', -- 'admin', 'seller'
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 2. Origins (Procedencia)
CREATE TABLE IF NOT EXISTS core.origins (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) UNIQUE NOT NULL, -- 'Temu', 'AliExpress', 'Lima', etc.
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 3. Products ("Padre")
CREATE TABLE IF NOT EXISTS core.products (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    origin_id INTEGER REFERENCES core.origins(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 4. Product Variants ("Hijos" - Matriz de Tallas)
CREATE TABLE IF NOT EXISTS core.product_variants (
    id SERIAL PRIMARY KEY,
    product_id INTEGER REFERENCES core.products(id) ON DELETE CASCADE,
    sku VARCHAR(100) UNIQUE,
    barcode VARCHAR(100) UNIQUE NOT NULL,
    size VARCHAR(50) NOT NULL, -- XL, XXL, 3XL, etc.
    price DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    stock INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 5. Payment Methods
CREATE TABLE IF NOT EXISTS core.payment_methods (
    id SERIAL PRIMARY KEY,
    name VARCHAR(50) UNIQUE NOT NULL, -- 'Efectivo', 'Yape', 'POS Niubiz'
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 6. Sales
CREATE TABLE IF NOT EXISTS core.sales (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES core.users(id),
    payment_method_id INTEGER REFERENCES core.payment_methods(id),
    total_amount DECIMAL(10, 2) NOT NULL,
    status VARCHAR(50) DEFAULT 'completed', -- 'completed', 'cancelled'
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 7. Sale Items
CREATE TABLE IF NOT EXISTS core.sale_items (
    id SERIAL PRIMARY KEY,
    sale_id INTEGER REFERENCES core.sales(id) ON DELETE CASCADE,
    variant_id INTEGER REFERENCES core.product_variants(id),
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    unit_price DECIMAL(10, 2) NOT NULL,
    subtotal DECIMAL(10, 2) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 8. Cash Sessions (Cierre de Caja / Arqueo)
CREATE TABLE IF NOT EXISTS core.cash_sessions (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES core.users(id),
    opening_time TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    closing_time TIMESTAMP WITH TIME ZONE,
    opening_balance DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    expected_balance DECIMAL(10, 2) NOT NULL DEFAULT 0.00, -- Sum of opening + cash sales
    actual_balance DECIMAL(10, 2), -- Hand-counted cash
    difference DECIMAL(10, 2), -- actual - expected
    notes TEXT,
    status VARCHAR(50) DEFAULT 'open', -- 'open', 'closed'
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Indexes for performance and reporting (Explicitly in core schema)
CREATE INDEX IF NOT EXISTS idx_products_origin ON core.products(origin_id);
CREATE INDEX IF NOT EXISTS idx_variants_barcode ON core.product_variants(barcode);
CREATE INDEX IF NOT EXISTS idx_sales_created_at ON core.sales(created_at);
CREATE INDEX IF NOT EXISTS idx_sales_user ON core.sales(user_id);
