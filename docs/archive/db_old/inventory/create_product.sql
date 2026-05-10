-- Curvystyle - Inventory Query: Create Product with Matrix
-- Location: docs/db/inventory/create_product.sql
-- Note: 'category' arrives as a JSON array (from Ant Design tags mode),
--       we extract the first element. 'originId' may be null.

CREATE OR REPLACE FUNCTION inventory.create_product(req json)
RETURNS json
LANGUAGE plpgsql
AS $function$
DECLARE
    v_product_id INTEGER;
    v_category   VARCHAR(100);
    result json;
BEGIN
    -- Extract first element if category is a JSON array, otherwise use as string
    IF json_typeof(req->'category') = 'array' THEN
        v_category := req->'category'->>0;
    ELSE
        v_category := req->>'category';
    END IF;

    -- 1. Insert product
    INSERT INTO inventory.products (name, description, origin_id, category, image_url)
    VALUES (
        req->>'name',
        COALESCE(req->>'description', ''),
        NULLIF(req->>'originId', '')::integer,
        COALESCE(v_category, ''),
        COALESCE(req->>'imageUrl', '')
    )
    RETURNING id INTO v_product_id;

    -- 2. Insert variants from JSON array
    INSERT INTO inventory.product_variants (product_id, sku, barcode, size, price, stock)
    SELECT
        v_product_id,
        NULLIF(v.sku, ''),
        v.barcode,
        v.size,
        v.price,
        v.stock
    FROM json_to_recordset(req->'variants') AS v(sku VARCHAR, barcode VARCHAR, size VARCHAR, price DECIMAL, stock INTEGER);

    -- 3. Log initial stock adjustments
    INSERT INTO inventory.inventory_adjustments (variant_id, user_id, quantity_change, reason)
    SELECT id, NULL, stock, 'Carga inicial'
    FROM inventory.product_variants
    WHERE product_id = v_product_id AND stock > 0;

    -- 4. Return created product summary
    SELECT json_build_object(
        'id',       v_product_id,
        'name',     req->>'name',
        'category', v_category,
        'variants', (
            SELECT json_agg(json_build_object(
                'id',      v.id,
                'sku',     v.sku,
                'barcode', v.barcode,
                'size',    v.size,
                'price',   v.price,
                'stock',   v.stock
            ))
            FROM inventory.product_variants v
            WHERE v.product_id = v_product_id
        )
    ) INTO result;

    RETURN result;
END
$function$;
