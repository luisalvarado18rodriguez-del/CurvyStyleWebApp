-- Function to update a product and its variants atomically
CREATE OR REPLACE FUNCTION inventory.update_product(p_id INTEGER, p_data JSON)
RETURNS JSON AS $$
DECLARE
    v_variant JSON;
BEGIN
    -- 1. Update basic product info
    UPDATE inventory.products
    SET 
        name = p_data->>'name',
        description = p_data->>'description',
        origin_id = (p_data->>'originId')::INTEGER,
        category = p_data->>'category',
        image_url = p_data->>'imageUrl',
        updated_at = CURRENT_TIMESTAMP
    WHERE id = p_id;

    -- 2. Sync Variants (Upsert logic)
    FOR v_variant IN SELECT * FROM json_array_elements(p_data->'variants')
    LOOP
        IF (v_variant->>'id') IS NOT NULL THEN
            -- Update existing variant
            UPDATE inventory.product_variants
            SET 
                size = v_variant->>'size',
                price = (v_variant->>'price')::DECIMAL,
                stock = (v_variant->>'stock')::INTEGER,
                barcode = v_variant->>'barcode',
                sku = v_variant->>'sku',
                updated_at = CURRENT_TIMESTAMP
            WHERE id = (v_variant->>'id')::INTEGER;
        ELSE
            -- Insert new variant if it doesn't have an ID
            INSERT INTO inventory.product_variants (product_id, size, price, stock, barcode, sku)
            VALUES (
                p_id, 
                v_variant->>'size', 
                (v_variant->>'price')::DECIMAL, 
                (v_variant->>'stock')::INTEGER, 
                v_variant->>'barcode', 
                v_variant->>'sku'
            );
        END IF;
    END LOOP;

    RETURN json_build_object(
        'success', true,
        'message', 'Producto y variantes actualizados correctamente'
    );
EXCEPTION WHEN OTHERS THEN
    RETURN json_build_object(
        'success', false,
        'message', SQLERRM
    );
END;
$$ LANGUAGE plpgsql;
