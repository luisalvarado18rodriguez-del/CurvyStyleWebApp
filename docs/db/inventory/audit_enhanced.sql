-- Add price column to movements
ALTER TABLE inventory.stock_movements ADD COLUMN IF NOT EXISTS unit_price DECIMAL(10,2);

-- Update the update_product function to record movements
CREATE OR REPLACE FUNCTION inventory.update_product(p_data JSON)
RETURNS JSON AS $$
DECLARE
    v_product_id INTEGER;
    v_variant JSON;
    v_user_id INTEGER;
    v_old_stock INTEGER;
BEGIN
    v_user_id := (p_data->>'userId')::INTEGER;

    -- 1. Update/Insert Product
    IF p_data->>'id' IS NOT NULL THEN
        UPDATE inventory.products SET
            name = p_data->>'name',
            category = p_data->>'category',
            updated_at = CURRENT_TIMESTAMP
        WHERE id = (p_data->>'id')::INTEGER;
        v_product_id := (p_data->>'id')::INTEGER;
    ELSE
        INSERT INTO inventory.products (name, category)
        VALUES (p_data->>'name', p_data->>'category')
        RETURNING id INTO v_product_id;
    END IF;

    -- 2. Process Variants
    FOR v_variant IN SELECT * FROM json_array_elements(p_data->'variants')
    LOOP
        IF v_variant->>'id' IS NOT NULL THEN
            -- Get old stock for audit
            SELECT stock INTO v_old_stock FROM inventory.product_variants WHERE id = (v_variant->>'id')::INTEGER;

            UPDATE inventory.product_variants SET
                size = v_variant->>'size',
                price = (v_variant->>'price')::DECIMAL,
                stock = (v_variant->>'stock')::INTEGER
            WHERE id = (v_variant->>'id')::INTEGER;

            -- Record movement if stock changed
            IF v_old_stock != (v_variant->>'stock')::INTEGER THEN
                INSERT INTO inventory.stock_movements (variant_id, user_id, type, quantity, unit_price, notes)
                VALUES (
                    (v_variant->>'id')::INTEGER, 
                    v_user_id, 
                    CASE WHEN (v_variant->>'stock')::INTEGER > v_old_stock THEN 'ADDITION' ELSE 'ADJUSTMENT' END,
                    (v_variant->>'stock')::INTEGER - v_old_stock,
                    (v_variant->>'price')::DECIMAL,
                    'Actualización manual de stock'
                );
            END IF;
        ELSE
            -- New variant
            INSERT INTO inventory.product_variants (product_id, size, price, stock)
            VALUES (v_product_id, v_variant->>'size', (v_variant->>'price')::DECIMAL, (v_variant->>'stock')::INTEGER)
            RETURNING id INTO v_old_stock; -- reuse variable for new variant id

            -- Record initial stock
            INSERT INTO inventory.stock_movements (variant_id, user_id, type, quantity, unit_price, notes)
            VALUES (v_old_stock, v_user_id, 'INITIAL', (v_variant->>'stock')::INTEGER, (v_variant->>'price')::DECIMAL, 'Stock inicial');
        END IF;
    END LOOP;

    RETURN json_build_object('success', true, 'id', v_product_id);
END;
$$ LANGUAGE plpgsql;
