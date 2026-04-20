-- Curvystyle - Inventory Schema (Products & Matrix)
-- Location: docs/db/inventory/tables.sql

-- 1. Origins (Procedencia)
CREATE TABLE IF NOT EXISTS inventory.origins (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) UNIQUE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 2. Products
CREATE TABLE IF NOT EXISTS inventory.products (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    origin_id INTEGER REFERENCES inventory.origins(id),
    category VARCHAR(100),
    image_url TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 3. Product Variants (Matrix)
CREATE TABLE IF NOT EXISTS inventory.product_variants (
    id SERIAL PRIMARY KEY,
    product_id INTEGER REFERENCES inventory.products(id) ON DELETE CASCADE,
    sku VARCHAR(100) UNIQUE,
    barcode VARCHAR(100) UNIQUE NOT NULL,
    size VARCHAR(50) NOT NULL,
    price DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    stock INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 4. Inventory Adjustments (History)
CREATE TABLE IF NOT EXISTS inventory.inventory_adjustments (
    id SERIAL PRIMARY KEY,
    variant_id INTEGER REFERENCES inventory.product_variants(id) ON DELETE CASCADE,
    user_id INTEGER REFERENCES core.users(id),
    quantity_change INTEGER NOT NULL,
    reason VARCHAR(255),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_inventory_products_origin ON inventory.products(origin_id);
CREATE INDEX IF NOT EXISTS idx_inventory_variants_barcode ON inventory.product_variants(barcode);
CREATE INDEX IF NOT EXISTS idx_inventory_adjustments_variant ON inventory.inventory_adjustments(variant_id);
