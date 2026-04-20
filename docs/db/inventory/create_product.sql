-- Curvystyle - Inventory Query: Create Product with Matrix
-- Location: docs/db/inventory/create_product.sql

CREATE OR REPLACE FUNCTION inventory.create_product(req json)
RETURNS json
LANGUAGE plpgsql
AS $function$
DECLARE
    v_product_id INTEGER;
    result json;
BEGIN
    -- 1. Insert product
    INSERT INTO inventory.products (name, description, origin_id, category, image_url)
    VALUES (
        req->>'name', 
        COALESCE(req->>'description', ''), 
        (req->>'originId')::integer, 
        COALESCE(req->>'category', ''), 
        COALESCE(req->>'imageUrl', '')
    )
    RETURNING id INTO v_product_id;

    -- 2. Insert variants from JSON array
    INSERT INTO inventory.product_variants (product_id, sku, barcode, size, price, stock)
    SELECT 
        v_product_id, 
        v.sku, 
        v.barcode, 
        v.size, 
        v.price, 
        v.stock
    FROM json_to_recordset(req->'variants') AS v(sku VARCHAR, barcode VARCHAR, size VARCHAR, price DECIMAL, stock INTEGER);

    -- 3. Log initial stock adjustments
    INSERT INTO inventory.inventory_adjustments (variant_id, user_id, quantity_change, reason)
    SELECT id, NULL, stock, 'Carga inicial'
    FROM inventory.product_variants
    WHERE product_id = v_product_id;

    -- 4. Get final object
    SELECT json_build_object(
        'id', v_product_id,
        'name', req->>'name',
        'variants', (SELECT json_agg(v.*) FROM inventory.product_variants v WHERE v.product_id = v_product_id)
    ) INTO result;

    RETURN result;
END
$function$;
